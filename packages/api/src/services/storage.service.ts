import { Storage } from '@google-cloud/storage';
import { config } from '../config';

// Initialize GCS client
let storage: Storage | null = null;

function getStorage(): Storage {
  if (!storage) {
    if (config.gcs.privateKey && config.gcs.clientEmail) {
      // Use service account credentials
      storage = new Storage({
        projectId: config.gcs.projectId,
        credentials: {
          client_email: config.gcs.clientEmail,
          private_key: config.gcs.privateKey.replace(/\\n/g, '\n'),
        },
      });
    } else {
      // Check for GOOGLE_APPLICATION_CREDENTIALS env var or throw helpful error
      if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        console.error('Storage credentials not configured. Set GCS_PRIVATE_KEY and GCS_CLIENT_EMAIL env vars, or set GOOGLE_APPLICATION_CREDENTIALS to a service account JSON file path.');
      }
      // Use default credentials (from GOOGLE_APPLICATION_CREDENTIALS or gcloud auth)
      storage = new Storage({
        projectId: config.gcs.projectId,
      });
    }
  }
  return storage;
}

export interface UploadOptions {
  folder?: string;
  makePublic?: boolean;
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface UploadResult {
  publicUrl: string;
  gcsPath: string;
  fileName: string;
}

class StorageService {
  private bucketName = config.gcs.bucketName;
  private isFirebaseBucket = this.bucketName.includes('firebasestorage.app') || this.bucketName.includes('.appspot.com');

  /**
   * Get the public URL for a file path
   * Handles both regular GCS and Firebase Storage buckets
   */
  private buildPublicUrl(gcsPath: string): string {
    if (this.isFirebaseBucket) {
      // Firebase Storage URL format
      const encodedPath = encodeURIComponent(gcsPath);
      return `https://firebasestorage.googleapis.com/v0/b/${this.bucketName}/o/${encodedPath}?alt=media`;
    }
    // Regular GCS URL format
    return `https://storage.googleapis.com/${this.bucketName}/${gcsPath}`;
  }

  /**
   * Upload a buffer to GCS
   */
  async uploadBuffer(
    buffer: Buffer,
    fileName: string,
    options: UploadOptions = {}
  ): Promise<UploadResult> {
    const { folder = '', makePublic = true, contentType, metadata } = options;

    const gcsPath = folder ? `${folder}/${fileName}` : fileName;
    const bucket = getStorage().bucket(this.bucketName);
    const file = bucket.file(gcsPath);

    // Firebase Storage uses uniform bucket-level access, so we can't set per-object ACLs
    await file.save(buffer, {
      contentType,
      metadata: metadata ? { metadata } : undefined,
      ...(this.isFirebaseBucket ? {} : { public: makePublic }),
    });

    const publicUrl = this.buildPublicUrl(gcsPath);

    return {
      publicUrl,
      gcsPath,
      fileName,
    };
  }

  /**
   * Upload a file from disk to GCS
   */
  async uploadFile(
    filePath: string,
    destinationFileName: string,
    options: UploadOptions = {}
  ): Promise<UploadResult> {
    const { folder = '', makePublic = true, contentType, metadata } = options;

    const gcsPath = folder ? `${folder}/${destinationFileName}` : destinationFileName;
    const bucket = getStorage().bucket(this.bucketName);

    // Firebase Storage uses uniform bucket-level access, so we can't set per-object ACLs
    await bucket.upload(filePath, {
      destination: gcsPath,
      contentType,
      metadata: metadata ? { metadata } : undefined,
      ...(this.isFirebaseBucket ? {} : { public: makePublic }),
    });

    const publicUrl = this.buildPublicUrl(gcsPath);

    return {
      publicUrl,
      gcsPath,
      fileName: destinationFileName,
    };
  }

  /**
   * Delete a file from GCS
   */
  async deleteFile(gcsPath: string): Promise<void> {
    const bucket = getStorage().bucket(this.bucketName);
    const file = bucket.file(gcsPath);

    try {
      await file.delete();
    } catch (error: any) {
      // Ignore 404 errors (file already deleted)
      if (error.code !== 404) {
        throw error;
      }
    }
  }

  /**
   * Check if a file exists in GCS
   */
  async fileExists(gcsPath: string): Promise<boolean> {
    const bucket = getStorage().bucket(this.bucketName);
    const file = bucket.file(gcsPath);
    const [exists] = await file.exists();
    return exists;
  }

  /**
   * Download a file from GCS as a string (for text files)
   */
  async downloadAsString(gcsPath: string): Promise<string> {
    const bucket = getStorage().bucket(this.bucketName);
    const file = bucket.file(gcsPath);
    const [contents] = await file.download();
    return contents.toString('utf-8');
  }

  /**
   * Download a file from GCS as a buffer
   */
  async downloadAsBuffer(gcsPath: string): Promise<Buffer> {
    const bucket = getStorage().bucket(this.bucketName);
    const file = bucket.file(gcsPath);
    const [contents] = await file.download();
    return contents;
  }

  /**
   * Get the public URL for a GCS path
   */
  getPublicUrl(gcsPath: string): string {
    return this.buildPublicUrl(gcsPath);
  }

  /**
   * Extract GCS path from a public URL
   */
  extractGcsPath(publicUrl: string): string | null {
    if (this.isFirebaseBucket) {
      // Firebase Storage URL format: https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{encodedPath}?alt=media
      const match = publicUrl.match(/firebasestorage\.googleapis\.com\/v0\/b\/[^/]+\/o\/([^?]+)/);
      if (match) {
        return decodeURIComponent(match[1]);
      }
    } else {
      // Regular GCS URL format
      const prefix = `https://storage.googleapis.com/${this.bucketName}/`;
      if (publicUrl.startsWith(prefix)) {
        return publicUrl.slice(prefix.length);
      }
    }
    return null;
  }
}

export const storageService = new StorageService();
