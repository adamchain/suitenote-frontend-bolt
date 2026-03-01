/**
 * Universal Import Processor
 * Handles batch processing of import jobs for all entity types
 */

import mongoose from 'mongoose';
import { ImportJobModel, ImportJobDocument } from '../../../models/schemas/importJob.schema';
import { getImportHandler, ImportContext } from './index';

const BATCH_SIZE = 100;
const MAX_CONCURRENT_JOBS = 5;
const MAX_ERRORS_PER_JOB = 500;

interface ProcessResult {
  jobsProcessed: number;
  recordsProcessed: number;
  errors: string[];
}

/**
 * Process pending import jobs
 * Called by the scheduler every few seconds
 */
export async function processImportJobs(): Promise<ProcessResult> {
  const result: ProcessResult = {
    jobsProcessed: 0,
    recordsProcessed: 0,
    errors: [],
  };

  try {
    // Find jobs that need processing
    const jobs = await ImportJobModel.find({
      status: { $in: ['pending', 'processing'] },
    })
      .sort({ createdAt: 1 })
      .limit(MAX_CONCURRENT_JOBS);

    if (jobs.length === 0) {
      return result;
    }

    // Process each job
    for (const job of jobs) {
      try {
        await processJob(job);
        result.jobsProcessed++;
        result.recordsProcessed += BATCH_SIZE;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        result.errors.push(`Job ${job._id}: ${errorMessage}`);

        // Mark job as failed
        await ImportJobModel.updateOne(
          { _id: job._id },
          {
            $set: {
              status: 'failed',
              completedAt: new Date(),
            },
            $push: {
              importErrors: {
                row: 0,
                message: `Import failed: ${errorMessage}`,
              },
            },
          }
        );
      }
    }
  } catch (error) {
    result.errors.push(error instanceof Error ? error.message : 'Unknown error');
  }

  return result;
}

/**
 * Process a single import job batch
 */
async function processJob(job: ImportJobDocument): Promise<void> {
  // Get handler for this entity type
  const handler = getImportHandler(job.type);
  if (!handler) {
    throw new Error(`No handler found for entity type: ${job.type}`);
  }

  // If job is pending, mark as processing and set start time
  if (job.status === 'pending') {
    await ImportJobModel.updateOne(
      { _id: job._id },
      {
        $set: {
          status: 'processing',
          startedAt: new Date(),
        },
      }
    );
  }

  // Reload job to get fresh data
  const freshJob = await ImportJobModel.findById(job._id);
  if (!freshJob) {
    throw new Error('Job not found');
  }

  // Check if job was cancelled
  if (freshJob.status === 'cancelled') {
    return;
  }

  // Calculate batch range
  const startIndex = freshJob.processedRecords;
  const endIndex = Math.min(startIndex + BATCH_SIZE, freshJob.totalRecords);

  // If already complete, finalize
  if (startIndex >= freshJob.totalRecords) {
    await finalizeJob(freshJob._id);
    return;
  }

  // Get batch of records
  const batch = freshJob.data.slice(startIndex, endIndex);

  // Build import context
  const context: ImportContext = {
    organizationId: freshJob.organizationId,
    userId: freshJob.createdBy,
    job: freshJob,
    sourcePlatform: freshJob.sourcePlatform,
  };

  // Process each record in batch
  let batchSuccess = 0;
  let batchFailed = 0;
  let batchSkipped = 0;
  let batchDuplicates = 0;
  const batchErrors: Array<{ row: number; message: string; field?: string; value?: any }> = [];

  for (let i = 0; i < batch.length; i++) {
    const record = batch[i];
    const rowIndex = startIndex + i;

    const result = await handler.processRecord(record, rowIndex, context);

    if (result.success) {
      if (result.skipped) {
        batchSkipped++;
        if (result.duplicate) {
          batchDuplicates++;
        }
      } else {
        batchSuccess++;
        if (result.duplicate) {
          batchDuplicates++;
        }
      }
    } else {
      batchFailed++;
      if (result.error && batchErrors.length < MAX_ERRORS_PER_JOB) {
        batchErrors.push(result.error);
      }
    }
  }

  // Update job with batch results
  const updateQuery: any = {
    $inc: {
      processedRecords: batch.length,
      successCount: batchSuccess,
      failureCount: batchFailed,
      skippedCount: batchSkipped,
      duplicateCount: batchDuplicates,
    },
  };

  if (batchErrors.length > 0) {
    updateQuery.$push = {
      importErrors: { $each: batchErrors },
    };
  }

  await ImportJobModel.updateOne({ _id: freshJob._id }, updateQuery);

  // Check if job is complete
  const newProcessed = freshJob.processedRecords + batch.length;
  if (newProcessed >= freshJob.totalRecords) {
    await finalizeJob(freshJob._id);
  }
}

/**
 * Finalize a completed job
 */
async function finalizeJob(jobId: mongoose.Types.ObjectId): Promise<void> {
  await ImportJobModel.updateOne(
    { _id: jobId },
    {
      $set: {
        status: 'completed',
        completedAt: new Date(),
      },
    }
  );
}

/**
 * Cancel a running import job
 */
export async function cancelImportJob(jobId: string): Promise<boolean> {
  const result = await ImportJobModel.updateOne(
    {
      _id: new mongoose.Types.ObjectId(jobId),
      status: { $in: ['pending', 'processing'] },
    },
    {
      $set: {
        status: 'cancelled',
        completedAt: new Date(),
      },
    }
  );

  return result.modifiedCount > 0;
}

/**
 * Get active import jobs count
 */
export async function getActiveImportJobsCount(): Promise<number> {
  return ImportJobModel.countDocuments({
    status: { $in: ['pending', 'processing'] },
  });
}
