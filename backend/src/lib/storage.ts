import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env.js";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB (Section 5.1)
export const SIGNED_URL_EXPIRES_SECONDS = 600; // 10 minutes (Section 6.3)

export const s3 = new S3Client({
  region: env.S3_REGION,
  ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  },
});

export async function createPresignedUploadUrl(
  storageKey: string,
  mime: string,
  sizeBytes: number
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: storageKey,
    ContentType: mime,
    ContentLength: sizeBytes,
  });
  return getSignedUrl(s3, command, { expiresIn: SIGNED_URL_EXPIRES_SECONDS });
}

export async function createPresignedDownloadUrl(
  storageKey: string
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: storageKey,
  });
  return getSignedUrl(s3, command, { expiresIn: SIGNED_URL_EXPIRES_SECONDS });
}

export async function verifyUploadedObject(
  storageKey: string
): Promise<{ exists: true; contentLength: number | null; contentType: string | null } | { exists: false }> {
  try {
    const res = await s3.send(
      new HeadObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: storageKey,
      })
    );
    return {
      exists: true,
      contentLength: typeof res.ContentLength === "number" ? res.ContentLength : null,
      contentType: res.ContentType ?? null,
    };
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    const name = (err as { name?: string })?.name;
    if (status === 404 || name === "NotFound" || name === "NoSuchKey") {
      return { exists: false };
    }
    throw err;
  }
}

export async function getObjectText(
  storageKey: string,
  maxBytes = 10 * 1024 * 1024
): Promise<string> {
  const res = await s3.send(
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: storageKey,
    })
  );
  if (!res.Body) throw new Error("Empty object body");
  if (typeof res.ContentLength === "number" && res.ContentLength > maxBytes) {
    throw new Error(`File exceeds maximum readable size (${maxBytes} bytes)`);
  }
  return res.Body.transformToString("utf-8");
}

export async function putObjectBuffer(
  storageKey: string,
  body: Buffer | string,
  mime: string
): Promise<number> {
  const buf = typeof body === "string" ? Buffer.from(body, "utf-8") : body;
  await s3.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: storageKey,
      Body: buf,
      ContentType: mime,
      ContentLength: buf.byteLength,
    })
  );
  return buf.byteLength;
}
