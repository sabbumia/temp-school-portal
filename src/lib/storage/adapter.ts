import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";

/**
 * Storage adapter. The app only talks to this interface, so the provider can
 * change without touching feature code. There is no local-disk fallback: files
 * on a serverless filesystem would vanish, so a missing bucket is a hard error.
 */
export interface StorageAdapter {
  put(input: { key: string; body: Buffer; contentType: string }): Promise<void>;
  get(key: string): Promise<{ body: Uint8Array; contentType: string | undefined; size: number }>;
  head(key: string): Promise<{ size: number; contentType: string | undefined } | null>;
  delete(key: string): Promise<void>;
  /** Short-lived signed download link. Only call after an access check. */
  signedUrl(key: string, opts?: { expiresInSec?: number; downloadName?: string }): Promise<string>;
}

class S3StorageAdapter implements StorageAdapter {
  private readonly client: S3Client;
  constructor(private readonly bucket: string) {
    this.client = new S3Client({
      endpoint: env.STORAGE_ENDPOINT,
      region: env.STORAGE_REGION,
      forcePathStyle: true, // Neon object storage uses path-style addressing
      credentials: {
        accessKeyId: env.STORAGE_ACCESS_KEY_ID,
        secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
      },
    });
  }

  async put({ key, body, contentType }: { key: string; body: Buffer; contentType: string }) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ContentDisposition: "attachment",
        CacheControl: "private, max-age=0, no-store",
      }),
    );
  }

  async get(key: string) {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!res.Body) throw new Error(`Empty storage object: ${key}`);
    const body = await res.Body.transformToByteArray();
    return { body, contentType: res.ContentType, size: body.byteLength };
  }

  async head(key: string) {
    try {
      const res = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { size: Number(res.ContentLength ?? 0), contentType: res.ContentType };
    } catch (e) {
      const status = (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404) return null;
      throw e;
    }
  }

  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async signedUrl(key: string, opts: { expiresInSec?: number; downloadName?: string } = {}) {
    const safeName = opts.downloadName?.replace(/[^\w.\- ]+/g, "_").slice(0, 120);
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentDisposition: safeName ? `attachment; filename="${safeName}"` : undefined,
      }),
      { expiresIn: Math.min(opts.expiresInSec ?? 60, 300) },
    );
  }
}

let privateAdapter: StorageAdapter | undefined;

/** The private bucket (every file in this app is served only through checked routes). */
export function getPrivateStorage(): { adapter: StorageAdapter; bucket: string } {
  const bucket = env.STORAGE_BUCKET_PRIVATE;
  privateAdapter ??= new S3StorageAdapter(bucket);
  return { adapter: privateAdapter, bucket };
}
