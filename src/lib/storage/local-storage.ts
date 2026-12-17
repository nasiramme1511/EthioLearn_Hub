import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  SignedUrlOptions,
  StorageProvider,
  UploadObjectInput,
  UploadObjectResult,
} from "./storage-provider";

const DEFAULT_STORAGE_ROOT = path.resolve(process.cwd(), ".storage", "materials");

export function resolveSafeStoragePath(root: string, key: string): string {
  const cleaned = key.replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..")) {
    throw new Error("Invalid storage key");
  }
  const resolved = path.resolve(root, cleaned);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error("Storage key escapes root directory");
  }
  return resolved;
}

export class LocalStorageProvider implements StorageProvider {
  readonly name = "local" as const;
  private readonly root: string;

  constructor(root = DEFAULT_STORAGE_ROOT) {
    this.root = path.resolve(/*turbopackIgnore: true*/ root);
  }

  async upload(input: UploadObjectInput): Promise<UploadObjectResult> {
    const filePath = resolveSafeStoragePath(this.root, input.key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, input.body);
    const checksum = createHash("sha256").update(input.body).digest("hex");
    return {
      key: input.key,
      checksum,
      sizeBytes: input.body.byteLength,
    };
  }

  async read(key: string): Promise<Buffer> {
    const filePath = resolveSafeStoragePath(this.root, key);
    return readFile(filePath);
  }

  async getSignedUrl(key: string, options?: SignedUrlOptions): Promise<string> {
    const disposition = options?.disposition ?? "attachment";
    return `/api/v1/materials/storage?key=${encodeURIComponent(key)}&disposition=${disposition}`;
  }

  async delete(key: string): Promise<void> {
    const filePath = resolveSafeStoragePath(this.root, key);
    await rm(filePath, { force: true });
  }
}
