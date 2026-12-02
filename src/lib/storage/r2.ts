import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  R2_ACCESS_KEY_ID,
  R2_ACCOUNT_ID,
  R2_BUCKET_NAME,
  R2_SECRET_ACCESS_KEY,
  isR2Configured,
} from "@/lib/env";

/**
 * Cloudflare R2 via the S3-compatible API.
 * The bucket is private: every read is a short-lived presigned GET.
 * Credentials are read from the server environment only.
 */

export const R2_NOT_CONFIGURED =
  "Cloud storage is not connected yet. Add your Cloudflare R2 credentials to .env.local.";

let client: S3Client | null = null;

export function r2(): S3Client {
  if (!isR2Configured) throw new Error(R2_NOT_CONFIGURED);
  if (client) return client;
  client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
    // R2 rejects flexible checksums added by newer SDK defaults.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

export const BUCKET = R2_BUCKET_NAME;

/** Signed download URL — 5 minutes, private. */
export async function presignGet(
  key: string,
  opts: { expiresIn?: number; downloadName?: string; contentType?: string } = {},
) {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ...(opts.contentType ? { ResponseContentType: opts.contentType } : {}),
    ...(opts.downloadName
      ? {
          ResponseContentDisposition: `attachment; filename="${opts.downloadName.replace(/"/g, "")}"`,
        }
      : {}),
  });
  return getSignedUrl(r2(), command, { expiresIn: opts.expiresIn ?? 300 });
}

/** Signed single-PUT URL used by the browser for small files and thumbnails. */
export async function presignPut(
  key: string,
  contentType: string,
  expiresIn = 900,
) {
  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(r2(), command, { expiresIn });
}

export async function createMultipart(key: string, contentType: string) {
  const res = await r2().send(
    new CreateMultipartUploadCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: contentType,
    }),
  );
  if (!res.UploadId) throw new Error("R2 did not return an upload id");
  return res.UploadId;
}

export async function presignPart(
  key: string,
  uploadId: string,
  partNumber: number,
  expiresIn = 3600,
) {
  const command = new UploadPartCommand({
    Bucket: BUCKET,
    Key: key,
    UploadId: uploadId,
    PartNumber: partNumber,
  });
  return getSignedUrl(r2(), command, { expiresIn });
}

export async function completeMultipart(
  key: string,
  uploadId: string,
  parts: { partNumber: number; etag: string }[],
) {
  return r2().send(
    new CompleteMultipartUploadCommand({
      Bucket: BUCKET,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts
          .slice()
          .sort((a, b) => a.partNumber - b.partNumber)
          .map((p) => ({ PartNumber: p.partNumber, ETag: p.etag })),
      },
    }),
  );
}

export async function abortMultipart(key: string, uploadId: string) {
  await r2().send(
    new AbortMultipartUploadCommand({
      Bucket: BUCKET,
      Key: key,
      UploadId: uploadId,
    }),
  );
}

export interface ObjectFacts {
  size: number;
  contentType: string | null;
  etag: string | null;
}

/** Server-side verification that the bytes really landed before we say "complete". */
export async function headObject(key: string): Promise<ObjectFacts> {
  const res = await r2().send(
    new HeadObjectCommand({ Bucket: BUCKET, Key: key }),
  );
  return {
    size: Number(res.ContentLength ?? 0),
    contentType: res.ContentType ?? null,
    etag: res.ETag ?? null,
  };
}

export async function deleteObject(key: string) {
  await r2().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export async function deleteObjects(keys: string[]) {
  if (keys.length === 0) return;
  // DeleteObjects caps at 1000 keys per call.
  for (let i = 0; i < keys.length; i += 1000) {
    await r2().send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) },
      }),
    );
  }
}

export function buildKey(
  userId: string,
  fileId: string,
  name: string,
  variant: "original" | "thumb",
) {
  const suffix = variant === "thumb" ? "thumb.webp" : name;
  return `${variant === "thumb" ? "thumbs" : "originals"}/${userId}/${fileId}/${suffix}`;
}
