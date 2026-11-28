import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { config } from "./config";

/**
 * Private object storage. Nothing here is web-served directly: every read goes through
 * a route that checks ownership, publication status or a paid entitlement.
 */
export interface Storage {
  put(key: string, file: string, contentType: string): Promise<void>;
  putBuffer(key: string, buf: Buffer, contentType: string): Promise<void>;
  /** Download to a local path (for FFmpeg). */
  fetchTo(key: string, file: string): Promise<void>;
  stat(key: string): Promise<{ size: number } | null>;
  /** Stream a byte range. */
  stream(key: string, range?: { start: number; end: number }): Promise<ReadableStream>;
  remove(key: string): Promise<void>;
}

function safeKey(key: string) {
  if (!/^[A-Za-z0-9/_.-]+$/.test(key) || key.includes("..")) throw new Error("bad storage key");
  return key;
}

class LocalStorage implements Storage {
  constructor(private dir: string) {}
  private p(key: string) {
    return path.join(this.dir, safeKey(key));
  }
  async put(key: string, file: string) {
    await fsp.mkdir(path.dirname(this.p(key)), { recursive: true });
    await fsp.copyFile(file, this.p(key));
  }
  async putBuffer(key: string, buf: Buffer) {
    await fsp.mkdir(path.dirname(this.p(key)), { recursive: true });
    await fsp.writeFile(this.p(key), buf);
  }
  async fetchTo(key: string, file: string) {
    await fsp.mkdir(path.dirname(file), { recursive: true });
    await fsp.copyFile(this.p(key), file);
  }
  async stat(key: string) {
    try {
      const s = await fsp.stat(this.p(key));
      return { size: s.size };
    } catch {
      return null;
    }
  }
  async stream(key: string, range?: { start: number; end: number }) {
    const rs = fs.createReadStream(this.p(key), range);
    return Readable.toWeb(rs) as ReadableStream;
  }
  async remove(key: string) {
    await fsp.rm(this.p(key), { force: true });
  }
}

class S3Storage implements Storage {
  private clientP = import("@aws-sdk/client-s3").then(
    (m) =>
      [
        m,
        new m.S3Client({
          region: config.s3.region,
          endpoint: config.s3.endpoint,
          credentials: { accessKeyId: config.s3.accessKeyId, secretAccessKey: config.s3.secretAccessKey },
        }),
      ] as const,
  );
  async put(key: string, file: string, contentType: string) {
    await this.putBuffer(key, await fsp.readFile(file), contentType);
  }
  async putBuffer(key: string, buf: Buffer, contentType: string) {
    const [m, c] = await this.clientP;
    await c.send(new m.PutObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key), Body: buf, ContentType: contentType }));
  }
  async fetchTo(key: string, file: string) {
    const [m, c] = await this.clientP;
    const r = await c.send(new m.GetObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key) }));
    await fsp.mkdir(path.dirname(file), { recursive: true });
    await fsp.writeFile(file, Buffer.from(await r.Body!.transformToByteArray()));
  }
  async stat(key: string) {
    const [m, c] = await this.clientP;
    try {
      const r = await c.send(new m.HeadObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key) }));
      return { size: Number(r.ContentLength ?? 0) };
    } catch {
      return null;
    }
  }
  async stream(key: string, range?: { start: number; end: number }) {
    const [m, c] = await this.clientP;
    const r = await c.send(
      new m.GetObjectCommand({
        Bucket: config.s3.bucket,
        Key: safeKey(key),
        Range: range ? `bytes=${range.start}-${range.end}` : undefined,
      }),
    );
    return r.Body!.transformToWebStream();
  }
  async remove(key: string) {
    const [m, c] = await this.clientP;
    await c.send(new m.DeleteObjectCommand({ Bucket: config.s3.bucket, Key: safeKey(key) }));
  }
}

let instance: Storage | undefined;
export function storage(): Storage {
  if (!instance) instance = config.storageDriver === "s3" ? new S3Storage() : new LocalStorage(config.storageDir);
  return instance;
}
