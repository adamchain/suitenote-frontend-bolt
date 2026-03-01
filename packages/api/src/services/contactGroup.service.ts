import mongoose from 'mongoose';
import { ContactGroup, IContactGroup } from '../models/schemas/contactGroup.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { NotFoundError, ValidationError } from '../utils/errors';

interface CreateGroupInput {
  organizationId: string;
  name: string;
  description?: string;
  color?: string;
  contactIds?: string[];
  createdBy: string;
}

interface UpdateGroupInput {
  name?: string;
  description?: string;
  color?: string;
}

class ContactGroupService {
  async getAll(organizationId: string): Promise<IContactGroup[]> {
    return ContactGroup.find({
      organizationId: new mongoose.Types.ObjectId(organizationId),
    }).sort({ name: 1 });
  }

  async getById(id: string, organizationId: string): Promise<IContactGroup> {
    const group = await ContactGroup.findOne({
      _id: new mongoose.Types.ObjectId(id),
      organizationId: new mongoose.Types.ObjectId(organizationId),
    });

    if (!group) {
      throw new NotFoundError('Contact group not found');
    }

    return group;
  }

  async create(input: CreateGroupInput): Promise<IContactGroup> {
    // Check for duplicate name
    const existing = await ContactGroup.findOne({
      organizationId: new mongoose.Types.ObjectId(input.organizationId),
      name: input.name,
    });

    if (existing) {
      throw new ValidationError('A group with this name already exists');
    }

    const group = await ContactGroup.create({
      organizationId: new mongoose.Types.ObjectId(input.organizationId),
      name: input.name,
      description: input.description,
      color: input.color,
      contactIds: input.contactIds?.map(id => new mongoose.Types.ObjectId(id)) || [],
      createdBy: new mongoose.Types.ObjectId(input.createdBy),
    });

    return group;
  }

  async update(id: string, organizationId: string, input: UpdateGroupInput): Promise<IContactGroup> {
    // Check for duplicate name if name is being changed
    if (input.name) {
      const existing = await ContactGroup.findOne({
        organizationId: new mongoose.Types.ObjectId(organizationId),
        name: input.name,
        _id: { $ne: new mongoose.Types.ObjectId(id) },
      });

      if (existing) {
        throw new ValidationError('A group with this name already exists');
      }
    }

    const group = await ContactGroup.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(id),
        organizationId: new mongoose.Types.ObjectId(organizationId),
      },
      { $set: input },
      { new: true }
    );

    if (!group) {
      throw new NotFoundError('Contact group not found');
    }

    return group;
  }

  async delete(id: string, organizationId: string): Promise<void> {
    const result = await ContactGroup.deleteOne({
      _id: new mongoose.Types.ObjectId(id),
      organizationId: new mongoose.Types.ObjectId(organizationId),
    });

    if (result.deletedCount === 0) {
      throw new NotFoundError('Contact group not found');
    }
  }

  async addContacts(id: string, organizationId: string, contactIds: string[]): Promise<IContactGroup> {
    const group = await ContactGroup.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(id),
        organizationId: new mongoose.Types.ObjectId(organizationId),
      },
      {
        $addToSet: {
          contactIds: {
            $each: contactIds.map(cid => new mongoose.Types.ObjectId(cid)),
          },
        },
      },
      { new: true }
    );

    if (!group) {
      throw new NotFoundError('Contact group not found');
    }

    return group;
  }

  async removeContacts(id: string, organizationId: string, contactIds: string[]): Promise<IContactGroup> {
    const group = await ContactGroup.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(id),
        organizationId: new mongoose.Types.ObjectId(organizationId),
      },
      {
        $pull: {
          contactIds: {
            $in: contactIds.map(cid => new mongoose.Types.ObjectId(cid)),
          },
        },
      },
      { new: true }
    );

    if (!group) {
      throw new NotFoundError('Contact group not found');
    }

    return group;
  }

  async getMembers(
    id: string,
    organizationId: string,
    options: { page?: number; limit?: number; search?: string } = {}
  ): Promise<{ contacts: any[]; total: number }> {
    const group = await this.getById(id, organizationId);

    const { page = 1, limit = 20, search } = options;
    const skip = (page - 1) * limit;

    const query: any = {
      _id: { $in: group.contactIds },
      organizationId: new mongoose.Types.ObjectId(organizationId),
    };

    if (search) {
      query.$or = [
        { 'attributes.firstName': { $regex: search, $options: 'i' } },
        { 'attributes.lastName': { $regex: search, $options: 'i' } },
        { 'attributes.email': { $regex: search, $options: 'i' } },
      ];
    }

    const [contacts, total] = await Promise.all([
      ContactModel.find(query).skip(skip).limit(limit).sort({ 'attributes.lastName': 1 }),
      ContactModel.countDocuments(query),
    ]);

    return { contacts, total };
  }
}

export const contactGroupService = new ContactGroupService();
