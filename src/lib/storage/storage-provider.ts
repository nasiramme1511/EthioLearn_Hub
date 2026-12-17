export interface UploadObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface UploadObjectResult {
  key: string;
  checksum: string;
  sizeBytes: number;
}

export interface SignedUrlOptions {
  expiresInSeconds?: number;
  fileName?: string;
  disposition?: "inline" | "attachment";
}

export interface StorageProvider {
  readonly name: "local" | "r2";
  upload(input: UploadObjectInput): Promise<UploadObjectResult>;
  read(key: string): Promise<Buffer>;
  getSignedUrl(key: string, options?: SignedUrlOptions): Promise<string>;
  delete(key: string): Promise<void>;
}
