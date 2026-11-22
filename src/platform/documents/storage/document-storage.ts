import type { Readable } from 'node:stream';

/**
 * Storage abstraction for uploaded documents. Callers only ever see a
 * `storageKey`; where the bytes physically live is a deployment decision.
 * A local-disk driver ships today; an S3-compatible driver can be added by
 * implementing this interface and switching DOCUMENT_STORAGE_DRIVER, without
 * touching the documents service or any caller.
 */
export const DOCUMENT_STORAGE = Symbol('DOCUMENT_STORAGE');

export interface PutResult {
  key: string;
  sizeBytes: number;
  checksumSha256: string;
}

export interface DocumentStorage {
  put(key: string, data: Buffer): Promise<PutResult>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  /** Optional streaming read for large files; the buffer API remains the contract. */
  createReadStream?(key: string): Readable;
}

/**
 * Minimal shape of a multipart file. Declared locally so the platform does not
 * depend on `@types/multer` just to name the parameter.
 */
export interface UploadedFileLike {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}
