import { ImportJobModel, ImportJobDocument } from '../../models/schemas/importJob.schema';
import { ContactModel } from '../../models/schemas/contact.schema';
import { contactService } from '../../services/contact.service';

const BATCH_SIZE = 100; // Process 100 records at a time

/**
 * Process pending contact import jobs.
 * Runs from the cron scheduler to handle background imports.
 */
export async function processContactImports(): Promise<{
  jobsProcessed: number;
  recordsProcessed: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let jobsProcessed = 0;
  let recordsProcessed = 0;

  // Find jobs that are pending or processing (in case of restart)
  const jobs = await ImportJobModel.find({
    type: 'contacts',
    status: { $in: ['pending', 'processing'] }
  })
    .sort({ createdAt: 1 })
    .limit(5); // Process up to 5 jobs at a time

  for (const job of jobs) {
    try {
      await processJob(job);
      jobsProcessed++;
      recordsProcessed += job.processedRecords;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Job ${job._id}: ${msg}`);
      console.error('[cron] contactImport: failed to process job', job._id, err);

      // Mark job as failed
      await ImportJobModel.findByIdAndUpdate(job._id, {
        status: 'failed',
        completedAt: new Date()
      });
    }
  }

  return { jobsProcessed, recordsProcessed, errors };
}

async function processJob(job: ImportJobDocument): Promise<void> {
  // Mark as processing if pending
  if (job.status === 'pending') {
    await ImportJobModel.findByIdAndUpdate(job._id, {
      status: 'processing',
      startedAt: new Date()
    });
  }

  const data = job.data;
  const startIndex = job.processedRecords;
  const endIndex = Math.min(startIndex + BATCH_SIZE, data.length);

  // Track batch results locally
  let batchSuccess = 0;
  let batchFailed = 0;
  let batchSkipped = 0;
  let batchProcessed = 0;
  const batchErrors: Array<{ row: number; message: string }> = [];

  // Process batch
  for (let i = startIndex; i < endIndex; i++) {
    const record = data[i];
    batchProcessed++;

    try {
      // Extract values with fallbacks
      const firstName = record.firstName || record.attributes?.firstName || '';
      const lastName = record.lastName || record.attributes?.lastName || '';
      const email = record.email || record.attributes?.email || '';
      const phone = record.phone || record.attributes?.phone || '';

      // Skip records with no identifying information at all
      if (!firstName && !lastName && !email && !phone) {
        batchFailed++;
        if (batchErrors.length < 100) {
          batchErrors.push({ row: i + 1, message: 'No contact information (name, email, or phone)' });
        }
        continue;
      }

      // Check for duplicates (by email or phone)
      if (email || phone) {
        const duplicateQuery: any = {
          organizationId: job.organizationId,
          $or: [] as any[]
        };
        if (email) {
          duplicateQuery.$or.push({ 'attributes.email': email.toLowerCase() });
        }
        if (phone) {
          const normalizedPhone = phone.replace(/\D/g, '');
          duplicateQuery.$or.push({ 'attributes.phone': { $regex: normalizedPhone } });
        }

        const existingContact = await ContactModel.findOne(duplicateQuery);
        if (existingContact) {
          batchSkipped++;
          continue;
        }
      }

      // Use first part of email as firstName fallback if nothing else
      let effectiveFirstName = firstName;
      let effectiveLastName = lastName;
      if (!effectiveFirstName && !effectiveLastName) {
        if (email) {
          const emailPrefix = email.split('@')[0];
          effectiveFirstName = emailPrefix;
          effectiveLastName = '(Imported)';
        } else if (phone) {
          effectiveFirstName = phone;
          effectiveLastName = '(Imported)';
        }
      } else if (!effectiveFirstName) {
        effectiveFirstName = '(Unknown)';
      } else if (!effectiveLastName) {
        effectiveLastName = '(Unknown)';
      }

      await contactService.create(
        {
          organizationId: job.organizationId.toString(),
          contactType: record.contactType || job.options.contactType || 'contact',
          attributes: {
            firstName: effectiveFirstName,
            lastName: effectiveLastName,
            email: email || undefined,
            phone: phone || undefined,
            address: record.address || record.attributes?.address,
            customFields: record.customFields || record.attributes?.customFields
          }
        },
        job.createdBy.toString()
      );
      batchSuccess++;
    } catch (err) {
      batchFailed++;
      const msg = err instanceof Error ? err.message : String(err);
      if (batchErrors.length < 100) {
        batchErrors.push({ row: i + 1, message: msg });
      }
    }
  }

  // Update job with batch results using atomic operations
  const newProcessedCount = startIndex + batchProcessed;
  const isCompleted = newProcessedCount >= job.totalRecords;

  const updateOps: any = {
    $inc: {
      processedRecords: batchProcessed,
      successCount: batchSuccess,
      failureCount: batchFailed,
      skippedCount: batchSkipped
    }
  };

  if (batchErrors.length > 0) {
    updateOps.$push = { importErrors: { $each: batchErrors } };
  }

  if (isCompleted) {
    updateOps.$set = { status: 'completed', completedAt: new Date() };
  }

  await ImportJobModel.findByIdAndUpdate(job._id, updateOps);

  // Update local job object for caller
  job.processedRecords = newProcessedCount;
}
