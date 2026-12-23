/**
 * Evidence storage adapter.
 *
 * Default: local disk under ./evidence. Files are NOT served through public
 * permanent URLs. Authorized administrators fetch them through a protected
 * API route that streams the file and sets short-lived cache headers.
 *
 * On serverless platforms (Vercel / Lambda) the project directory is
 * read-only, so without S3 configured the file is stored inline in the
 * database `storage_key` column as `inline:<mime>;base64,<data>` and decoded
 * on read. This keeps the check-out flow working without extra infrastructure.
 *
 * Optional: S3-compatible object storage via AWS SDK v3 when
 * S3_ENDPOINT / S3_BUCKET / S3_ACCESS_KEY / S3_SECRET_KEY are set.
 */

import { createHash } from "crypto";
import { promises as fs } from "fs";
import { dirname, join } from "path";

const UPLOAD_LIMIT_BYTES = Number(process.env.UPLOAD_LIMIT_BYTES ?? 10 * 1024 * 1024); // 10 MB
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const INLINE_PREFIX = "inline:";
const BASE64_MARKER = ";base64,";

const USE_S3 = Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET);
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
let s3Client: any = null;
let s3Bucket: string | null = null;

async function getS3() {
  if (!USE_S3) throw new Error("S3 is not configured");
  if (s3Client) return { client: s3Client, bucket: s3Bucket as string };
  // Lazy import so the package is optional.
  const { S3Client } = await import("@aws-sdk/client-s3");
  const endpoint = process.env.S3_ENDPOINT!;
  s3Client = new S3Client({
    endpoint,
    region: process.env.S3_REGION ?? "us-east-1",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY ?? "",
      secretAccessKey: process.env.S3_SECRET_KEY ?? "",
    },
    forcePathStyle: true,
  });
  s3Bucket = process.env.S3_BUCKET!;
  return { client: s3Client, bucket: s3Bucket as string };
}

export const MAX_FILE_SIZE = UPLOAD_LIMIT_BYTES;

export interface ValidatedFile {
  originalFilename: string;
  mimeType: string;
  size: number;
}

export function isInlineStorageKey(storageKey: string): boolean {
  return storageKey.startsWith(INLINE_PREFIX);
}

function toInlineStorageKey(buffer: Buffer, mimeType: string): string {
  const safeMime = ALLOWED_MIME_TYPES.has(mimeType) ? mimeType : "application/octet-stream";
  return `${INLINE_PREFIX}${safeMime}${BASE64_MARKER}${buffer.toString("base64")}`;
}

function parseInlineStorageKey(storageKey: string): { buffer: Buffer; mimeType: string } | null {
  if (!isInlineStorageKey(storageKey)) return null;
  const rest = storageKey.slice(INLINE_PREFIX.length);
  const markerIndex = rest.indexOf(BASE64_MARKER);
  if (markerIndex === -1) return null;
  const mimeType = rest.slice(0, markerIndex) || "application/octet-stream";
  const data = rest.slice(markerIndex + BASE64_MARKER.length);
  return { buffer: Buffer.from(data, "base64"), mimeType };
}

function getLocalRoot(): string {
  const configured = process.env.EVIDENCE_STORAGE_PATH?.trim();
  return configured || join(/*turbopackIgnore: true*/ process.cwd(), "evidence");
}

function resolveLocalPath(storageKey: string): string {
  const root = getLocalRoot();
  // Storage keys look like `evidence/<eventId>/<recordId>/<stage>/<file>`.
  // When the root itself is the evidence directory, avoid duplicating it.
  const relative = storageKey.replace(/^evidence[\\/]/, "");
  return join(/*turbopackIgnore: true*/ root, relative);
}

function mimeFromFilename(filename: string): string | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return null;
}

/**
 * Generate a storage key that is unguessable and scoped to event/attendance/stage.
 */
export function makeStorageKey(eventId: string, attendanceId: string, stage: string, filename: string): string {
  const ext = filename.toLowerCase().endsWith(".") ? "" : filename.slice(filename.lastIndexOf("."));
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : ".bin";
  const random = createHash("sha256").update(`${Date.now()}:${Math.random()}:${storageKeyNonce()}`).digest("hex").slice(0, 24);
  return `evidence/${eventId}/${attendanceId}/${stage}/${random}${safeExt}`;
}

function storageKeyNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("hex");
}

/**
 * Validate an uploaded file: extension, MIME type, size.
 * Note: MIME type / extension validation does not prove authenticity of the image content.
 */
export function validateFile(file: File): { ok: true; file: ValidatedFile } | { ok: false; error: string } {
  const name = file.name;
  const ext = name.lastIndexOf(".") === -1 ? "" : name.slice(name.lastIndexOf(".")).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { ok: false, error: `Định dạng tệp không được hỗ trợ "${ext}". Chỉ cho phép: .jpg, .jpeg, .png, .webp` };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { ok: false, error: `Tệp quá lớn. Dung lượng tối đa là ${Math.round(MAX_FILE_SIZE / 1024 / 1024)} MB.` };
  }
  // Some mobile browsers provide an empty or generic MIME type for camera
  // captures; fall back to the extension-derived MIME type in that case.
  let mime = file.type?.toLowerCase() ?? "";
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    const inferred = mimeFromFilename(name);
    if (!mime || mime === "application/octet-stream") {
      mime = inferred ?? "";
    } else {
      return { ok: false, error: `Kiểu MIME không được hỗ trợ "${mime}". Chỉ cho phép: image/jpeg, image/png, image/webp.` };
    }
  }
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return { ok: false, error: `Kiểu MIME không được hỗ trợ "${file.type ?? ""}". Chỉ cho phép: image/jpeg, image/png, image/webp.` };
  }
  return { ok: true, file: { originalFilename: name, mimeType: mime, size: file.size } };
}

/**
 * Read an uploaded File into a buffer and attach metadata.
 */
export async function readFileBuffer(file: File): Promise<Buffer> {
  const ab = await file.arrayBuffer();
  return Buffer.from(ab);
}

/**
 * Store a validated file buffer. Returns the storage key.
 */
export async function storeFile(params: {
  buffer: Buffer;
  storageKey: string;
  mimeType: string;
  eventId: string;
}): Promise<{ key: string; path: string }> {
  const { buffer, storageKey, mimeType } = params;

  if (USE_S3) {
    const { client, bucket } = await getS3();
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
      })
    );
    return { key: storageKey, path: `s3://${bucket}/${storageKey}` };
  }

  // Serverless filesystems are read-only; persist the evidence in the
  // database instead of trying (and failing) to write to disk.
  if (IS_SERVERLESS) {
    return { key: toInlineStorageKey(buffer, mimeType), path: "inline" };
  }

  try {
    const fullPath = resolveLocalPath(storageKey);
    await fs.mkdir(/*turbopackIgnore: true*/ dirname(fullPath), { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ fullPath, buffer);
    return { key: storageKey, path: fullPath };
  } catch (err) {
    console.warn("Local evidence storage unavailable, storing evidence inline in database:", err);
    return { key: toInlineStorageKey(buffer, mimeType), path: "inline" };
  }
}

/**
 * Retrieve a file buffer by storage key (server-side only).
 */
export async function getFileBuffer(storageKey: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const inline = parseInlineStorageKey(storageKey);
  if (inline) return inline;

  if (USE_S3) {
    const { client, bucket } = await getS3();
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
    // For S3 we return a signed URL instead of buffering; caller handles.
    const url = await getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: storageKey }),
      { expiresIn: 300 }
    );
    void url;
    return null; // S3 path handled via signed URL route
  }

  try {
    const fullPath = resolveLocalPath(storageKey);
    const buffer = await fs.readFile(/*turbopackIgnore: true*/ fullPath);
    const mime = mimeFromFilename(storageKey) ?? "application/octet-stream";
    return { buffer, mimeType: mime };
  } catch {
    return null;
  }
}

export function buildEvidenceUrl(storageKey: string): string {
  // Server-side proxy route that enforces authorization and returns the file.
  return `/api/admin/evidence?key=${encodeURIComponent(storageKey)}`;
}
