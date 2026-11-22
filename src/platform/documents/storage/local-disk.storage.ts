import { createHash } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import type { DocumentStorage, PutResult } from './document-storage';

/**
 * Local-disk driver. Keys are relative paths supplied by the documents
 * service (e.g. "2026/11/<uuid>.pdf"); every resolved path is re-checked
 * against the storage root so a crafted key can never escape it.
 *
 * Files are written with a content checksum so a later verification step can
 * prove the stored bytes are the ones that were verified.
 */
@Injectable()
export class LocalDiskStorage implements DocumentStorage {
  private readonly logger = new Logger(LocalDiskStorage.name);
  private readonly root: string;

  constructor(directory: string) {
    this.root = resolve(directory);
  }

  private resolveSafe(key: string): string {
    const target = resolve(this.root, key);
    if (target !== this.root && !target.startsWith(this.root + sep)) {
      throw new Error(`Refusing to access a path outside document storage: ${key}`);
    }
    return target;
  }

  async put(key: string, data: Buffer): Promise<PutResult> {
    const target = this.resolveSafe(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
    return {
      key,
      sizeBytes: data.byteLength,
      checksumSha256: createHash('sha256').update(data).digest('hex'),
    };
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      return await readFile(this.resolveSafe(key));
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.resolveSafe(key));
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        this.logger.warn(`Document blob already absent: ${key}`);
        return;
      }
      throw error;
    }
  }
}
