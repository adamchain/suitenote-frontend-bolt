import { Router } from 'express';
import { EmailListModel } from '../models/schemas/emailList.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess, sendCreated } from '../utils/response';
import mongoose from 'mongoose';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ List CRUD ============

// Create email list
router.post(
  '/',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { name, description, color, members, isDynamic, dynamicFilters } = req.body;

      const list = await EmailListModel.create({
        organizationId: req.user!.organizationId,
        name,
        description,
        color,
        members: members || [],
        isDynamic: isDynamic || false,
        dynamicFilters,
        createdBy: req.user!.userId,
      });

      sendCreated(res, list);
    } catch (error) {
      next(error);
    }
  }
);

// Get all email lists
router.get(
  '/',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const lists = await EmailListModel.find({
        organizationId: req.user!.organizationId,
      })
        .sort({ createdAt: -1 })
        .lean();

      sendSuccess(res, lists);
    } catch (error) {
      next(error);
    }
  }
);

// Get single email list with members populated
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const list = await EmailListModel.findOne({
        _id: req.params.id,
        organizationId: req.user!.organizationId,
      }).lean();

      if (!list) {
        return res.status(404).json({ error: 'Email list not found' });
      }

      // Populate contact details for contact members
      const contactIds = list.members
        .filter((m) => m.type === 'contact' && m.contactId)
        .map((m) => m.contactId);

      const contacts = await ContactModel.find({
        _id: { $in: contactIds },
      })
        .select('attributes')
        .lean();

      const contactMap = new Map(contacts.map((c) => [c._id.toString(), c]));

      // Enrich members with contact details
      const enrichedMembers = list.members.map((member) => {
        if (member.type === 'contact' && member.contactId) {
          const contact = contactMap.get(member.contactId.toString());
          return {
            ...member,
            contact: contact || null,
          };
        }
        return member;
      });

      sendSuccess(res, {
        ...list,
        members: enrichedMembers,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update email list
router.patch(
  '/:id',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { name, description, color, isDynamic, dynamicFilters } = req.body;

      const list = await EmailListModel.findOneAndUpdate(
        {
          _id: req.params.id,
          organizationId: req.user!.organizationId,
        },
        {
          ...(name && { name }),
          ...(description !== undefined && { description }),
          ...(color && { color }),
          ...(isDynamic !== undefined && { isDynamic }),
          ...(dynamicFilters !== undefined && { dynamicFilters }),
        },
        { new: true }
      );

      if (!list) {
        return res.status(404).json({ error: 'Email list not found' });
      }

      sendSuccess(res, list);
    } catch (error) {
      next(error);
    }
  }
);

// Delete email list
router.delete(
  '/:id',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const result = await EmailListModel.deleteOne({
        _id: req.params.id,
        organizationId: req.user!.organizationId,
      });

      if (result.deletedCount === 0) {
        return res.status(404).json({ error: 'Email list not found' });
      }

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Member Management ============

// Add members to list
router.post(
  '/:id/members',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { members } = req.body; // Array of { type, contactId?, email?, name? }

      if (!Array.isArray(members) || members.length === 0) {
        return res.status(400).json({ error: 'Members array is required' });
      }

      const list = await EmailListModel.findOne({
        _id: req.params.id,
        organizationId: req.user!.organizationId,
      });

      if (!list) {
        return res.status(404).json({ error: 'Email list not found' });
      }

      // Add new members with timestamp
      const newMembers = members.map((m: any) => ({
        type: m.type,
        contactId: m.contactId ? new mongoose.Types.ObjectId(m.contactId) : undefined,
        email: m.email?.toLowerCase()?.trim(),
        name: m.name?.trim(),
        addedAt: new Date(),
      }));

      // Avoid duplicates
      for (const newMember of newMembers) {
        const isDuplicate = list.members.some((existing) => {
          if (newMember.type === 'contact' && existing.type === 'contact') {
            return existing.contactId?.toString() === newMember.contactId?.toString();
          }
          if (newMember.type === 'external' && existing.type === 'external') {
            return existing.email === newMember.email;
          }
          return false;
        });

        if (!isDuplicate) {
          list.members.push(newMember);
        }
      }

      await list.save();

      sendSuccess(res, list);
    } catch (error) {
      next(error);
    }
  }
);

// Remove members from list
router.delete(
  '/:id/members',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { contactIds, emails } = req.body;

      const list = await EmailListModel.findOne({
        _id: req.params.id,
        organizationId: req.user!.organizationId,
      });

      if (!list) {
        return res.status(404).json({ error: 'Email list not found' });
      }

      // Remove specified members
      list.members = list.members.filter((member) => {
        if (member.type === 'contact' && contactIds?.includes(member.contactId?.toString())) {
          return false;
        }
        if (member.type === 'external' && emails?.includes(member.email)) {
          return false;
        }
        return true;
      });

      await list.save();

      sendSuccess(res, list);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Dynamic List Helpers ============

// Get contacts matching dynamic filters (for preview)
router.post(
  '/:id/preview',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const list = await EmailListModel.findOne({
        _id: req.params.id,
        organizationId: req.user!.organizationId,
      });

      if (!list) {
        return res.status(404).json({ error: 'Email list not found' });
      }

      if (!list.isDynamic) {
        // For static lists, just return member count
        return sendSuccess(res, {
          count: list.memberCount,
          contacts: [],
        });
      }

      // Build query from dynamic filters
      const query: any = {
        organizationId: req.user!.organizationId,
        'attributes.email': { $exists: true, $ne: '' },
      };

      if (list.dynamicFilters?.contactType) {
        query.contactType = list.dynamicFilters.contactType;
      }
      if (list.dynamicFilters?.status) {
        query.status = list.dynamicFilters.status;
      }
      if (list.dynamicFilters?.tags?.length) {
        query.tags = { $in: list.dynamicFilters.tags };
      }

      const [contacts, count] = await Promise.all([
        ContactModel.find(query).select('attributes contactType status').limit(100).lean(),
        ContactModel.countDocuments(query),
      ]);

      sendSuccess(res, {
        count,
        contacts,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get all emails for a list (for sending)
router.get(
  '/:id/emails',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const list = await EmailListModel.findOne({
        _id: req.params.id,
        organizationId: req.user!.organizationId,
      });

      if (!list) {
        return res.status(404).json({ error: 'Email list not found' });
      }

      let emails: Array<{ email: string; name?: string; contactId?: string }> = [];

      if (list.isDynamic && list.dynamicFilters) {
        // Build query from dynamic filters
        const query: any = {
          organizationId: req.user!.organizationId,
          'attributes.email': { $exists: true, $ne: '' },
        };

        if (list.dynamicFilters.contactType) {
          query.contactType = list.dynamicFilters.contactType;
        }
        if (list.dynamicFilters.status) {
          query.status = list.dynamicFilters.status;
        }
        if (list.dynamicFilters.tags?.length) {
          query.tags = { $in: list.dynamicFilters.tags };
        }

        const contacts = await ContactModel.find(query).select('attributes').lean();
        emails = contacts
          .filter((c) => c.attributes.email)
          .map((c) => ({
            email: c.attributes.email!,
            name: `${c.attributes.firstName || ''} ${c.attributes.lastName || ''}`.trim(),
            contactId: c._id.toString(),
          }));
      } else {
        // Static list - get emails from members
        const contactIds = list.members
          .filter((m) => m.type === 'contact' && m.contactId)
          .map((m) => m.contactId);

        const contacts = await ContactModel.find({
          _id: { $in: contactIds },
        })
          .select('attributes')
          .lean();

        const contactMap = new Map(contacts.map((c) => [c._id.toString(), c]));

        for (const member of list.members) {
          if (member.type === 'contact' && member.contactId) {
            const contact = contactMap.get(member.contactId.toString());
            if (contact?.attributes.email) {
              emails.push({
                email: contact.attributes.email,
                name: `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim(),
                contactId: member.contactId.toString(),
              });
            }
          } else if (member.type === 'external' && member.email) {
            emails.push({
              email: member.email,
              name: member.name,
            });
          }
        }
      }

      // Update last used
      await EmailListModel.updateOne(
        { _id: list._id },
        { lastUsedAt: new Date() }
      );

      sendSuccess(res, { emails, count: emails.length });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
