import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { randomUUID } from 'crypto';

/**
 * Storage abstraction. Uses local disk in the MVP; switching to S3/R2 only
 * requires implementing `save`/`read`/`remove` with the AWS SDK — nothing else changes.
 * The database stores only the `storageKey` returned here — never the binary.
 */
@Injectable()
export class StorageService {
  private readonly baseDir: string;

  constructor(private readonly config: ConfigService) {
    this.baseDir = resolve(
      this.config.get<string>('STORAGE_LOCAL_DIR', './uploads'),
    );
  }

  async save(userId: string, originalName: string, buffer: Buffer): Promise<string> {
    const ext = originalName.includes('.') ? originalName.split('.').pop() : 'bin';
    const key = `${userId}/${randomUUID()}.${ext}`;
    const fullPath = join(this.baseDir, key);
    await fs.mkdir(join(this.baseDir, userId), { recursive: true });
    await fs.writeFile(fullPath, buffer);
    return key;
  }

  read(key: string): Promise<Buffer> {
    return fs.readFile(join(this.baseDir, key));
  }

  async remove(key: string): Promise<void> {
    await fs.rm(join(this.baseDir, key), { force: true });
  }
}
