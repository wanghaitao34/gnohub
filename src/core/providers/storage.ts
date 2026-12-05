export interface StorageProvider {
  /** A short-lived URL for uploading one object directly from the browser. */
  createUploadUrl(key: string, contentType: string): Promise<{ url: string; expiresAt: Date }>;
  /** A short-lived URL for reading a private object. */
  createReadUrl(key: string, expiresInSeconds: number): Promise<string>;
  /** Public URL for objects stored in a public bucket (course covers, etc.). */
  publicUrl(key: string): string;
  delete(key: string): Promise<void>;
}
