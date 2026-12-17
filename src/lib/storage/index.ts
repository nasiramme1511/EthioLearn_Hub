import { LocalStorageProvider } from "./local-storage";
import { R2StorageProvider } from "./r2-storage";
import type { StorageProvider } from "./storage-provider";

export type { StorageProvider, UploadObjectInput, UploadObjectResult, SignedUrlOptions } from "./storage-provider";

let cachedProvider: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (cachedProvider) return cachedProvider;
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;

  if (accountId && accessKeyId && secretAccessKey && bucket) {
    cachedProvider = new R2StorageProvider({ accountId, accessKeyId, secretAccessKey, bucket });
  } else {
    const isProduction =
      process.env.APP_ENV === "production" ||
      (process.env.APP_ENV !== "test" && process.env.NODE_ENV === "production");
    if (isProduction) {
      throw new Error("R2 object storage must be fully configured in production");
    }
    cachedProvider = new LocalStorageProvider();
  }
  return cachedProvider;
}
