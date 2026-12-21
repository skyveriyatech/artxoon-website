import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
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
