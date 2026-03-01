import { ContactModel } from '../models/schemas/contact.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { FileModel } from '../models/schemas/file.schema';
import { EventModel } from '../models/schemas/event.schema';
import { WorkflowInstanceModel } from '../models/schemas/workflowInstance.schema';
import { WorkflowTemplateModel } from '../models/schemas/workflowTemplate.schema';
import { DealModel } from '../models/schemas/deal.schema';

export interface SearchResult {
  id: string;
  type: 'contact' | 'task' | 'invoice' | 'document' | 'event' | 'workflow' | 'workflow_template' | 'deal';
  title: string;
  subtitle?: string;
  url: string;
  icon?: string;
}

interface SearchOptions {
  organizationId: string;
  query: string;
  limit?: number;
  types?: string[];
}

class SearchService {
  async search(options: SearchOptions): Promise<SearchResult[]> {
    const { organizationId, query, limit = 10, types } = options;

    if (!query || query.trim().length < 2) {
      return [];
    }

    const searchRegex = new RegExp(query.trim(), 'i');
    const results: SearchResult[] = [];
    const perTypeLimit = Math.ceil(limit / 6);

    const searchTypes = types || ['contact', 'task', 'invoice', 'document', 'event', 'workflow', 'deal'];

    const searches: Promise<void>[] = [];

    // Search Contacts
    if (searchTypes.includes('contact')) {
      searches.push(
        ContactModel.find({
          organizationId,
          $or: [
            { 'attributes.firstName': searchRegex },
            { 'attributes.lastName': searchRegex },
            { 'attributes.email': searchRegex },
            { 'attributes.company': searchRegex },
            { 'attributes.phone': searchRegex },
          ],
        })
          .limit(perTypeLimit)
          .lean()
          .then((contacts) => {
            contacts.forEach((c) => {
              const name = `${c.attributes?.firstName || ''} ${c.attributes?.lastName || ''}`.trim();
              results.push({
                id: c._id.toString(),
                type: 'contact',
                title: name || c.attributes?.email || 'Unknown Contact',
                subtitle: c.attributes?.company || c.attributes?.email,
                url: `/contacts/${c._id}`,
              });
            });
          })
      );
    }

    // Search Tasks
    if (searchTypes.includes('task')) {
      searches.push(
        TaskModel.find({
          organizationId,
          $or: [
            { title: searchRegex },
            { description: searchRegex },
          ],
        })
          .limit(perTypeLimit)
          .lean()
          .then((tasks) => {
            tasks.forEach((t) => {
              results.push({
                id: t._id.toString(),
                type: 'task',
                title: t.title,
                subtitle: t.status,
                url: `/tasks/${t._id}`,
              });
            });
          })
      );
    }

    // Search Invoices
    if (searchTypes.includes('invoice')) {
      searches.push(
        InvoiceModel.find({
          organizationId,
          invoiceNumber: searchRegex,
        })
          .limit(perTypeLimit)
          .lean()
          .then((invoices) => {
            invoices.forEach((inv) => {
              results.push({
                id: inv._id.toString(),
                type: 'invoice',
                title: `Invoice ${inv.invoiceNumber}`,
                subtitle: inv.status,
                url: `/invoices/${inv._id}`,
              });
            });
          })
      );
    }

    // Search Documents/Files
    if (searchTypes.includes('document')) {
      searches.push(
        FileModel.find({
          organizationId,
          $or: [
            { fileName: searchRegex },
            { name: searchRegex },
            { description: searchRegex },
          ],
        })
          .limit(perTypeLimit)
          .lean()
          .then((files) => {
            files.forEach((f) => {
              results.push({
                id: f._id.toString(),
                type: 'document',
                title: f.fileName || f.name,
                subtitle: f.mimeType,
                url: '/files',
              });
            });
          })
      );
    }

    // Search Events
    if (searchTypes.includes('event')) {
      searches.push(
        EventModel.find({
          organizationId,
          $or: [
            { title: searchRegex },
            { description: searchRegex },
          ],
        })
          .limit(perTypeLimit)
          .lean()
          .then((events) => {
            events.forEach((e) => {
              results.push({
                id: e._id.toString(),
                type: 'event',
                title: e.title,
                subtitle: e.status,
                url: '/calendar',
              });
            });
          })
      );
    }

    // Search Workflow Instances
    if (searchTypes.includes('workflow')) {
      searches.push(
        WorkflowInstanceModel.find({
          organizationId,
        })
          .populate('templateId', 'name')
          .limit(perTypeLimit)
          .lean()
          .then((instances) => {
            instances.forEach((w) => {
              const templateName = (w.templateId as any)?.name || 'Workflow';
              if (templateName.match(searchRegex) || w.status?.match(searchRegex)) {
                results.push({
                  id: w._id.toString(),
                  type: 'workflow',
                  title: templateName,
                  subtitle: w.status,
                  url: `/workflows/instances/${w._id}`,
                });
              }
            });
          })
      );
    }

    // Search Deals
    if (searchTypes.includes('deal')) {
      searches.push(
        DealModel.find({
          organizationId,
          $or: [
            { name: searchRegex },
            { dealNumber: searchRegex },
          ],
        })
          .limit(perTypeLimit)
          .lean()
          .then((deals) => {
            deals.forEach((d) => {
              results.push({
                id: d._id.toString(),
                type: 'deal',
                title: d.name,
                subtitle: `Deal #${d.dealNumber}`,
                url: '/crm',
              });
            });
          })
      );
    }

    await Promise.all(searches);

    // Sort by relevance (exact matches first, then partial)
    const queryLower = query.toLowerCase();
    results.sort((a, b) => {
      const aExact = a.title.toLowerCase().includes(queryLower) ? 0 : 1;
      const bExact = b.title.toLowerCase().includes(queryLower) ? 0 : 1;
      return aExact - bExact;
    });

    return results.slice(0, limit);
  }
}

export const searchService = new SearchService();
