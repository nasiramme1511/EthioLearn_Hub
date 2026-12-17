import { createHash, createHmac } from "node:crypto";
import type {
  SignedUrlOptions,
  StorageProvider,
  UploadObjectInput,
  UploadObjectResult,
} from "./storage-provider";

const REQUEST_TIMEOUT_MS = 30_000;

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

function sha256Hex(data: Buffer | string) {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string) {
  return createHmac("sha256", key).update(data).digest();
}

function signingKey(secret: string, dateStamp: string) {
  const kDate = hmac(`AWS4${secret}`, dateStamp);
  const kRegion = hmac(kDate, "auto");
  const kService = hmac(kRegion, "s3");
  return hmac(kService, "aws4_request");
}

export class R2StorageProvider implements StorageProvider {
  readonly name = "r2" as const;

  constructor(private readonly config: R2Config) {}

  private host() {
    return `${this.config.accountId}.r2.cloudflarestorage.com`;
  }

  private signHeaders(method: string, key: string, payloadHash: string, contentType?: string) {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const canonicalUri = `/${this.config.bucket}/${key.replace(/^\/+/, "")}`;
    const headers: Record<string, string> = {
      host: this.host(),
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
    };
    if (contentType) headers["content-type"] = contentType;
    const sortedKeys = Object.keys(headers).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join("");
    const signedHeaders = sortedKeys.join(";");
    const canonicalRequest = [method, canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
    const scope = `${dateStamp}/auto/s3/aws4_request`;
    const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
    const signature = createHmac("sha256", signingKey(this.config.secretAccessKey, dateStamp))
      .update(stringToSign)
      .digest("hex");
    return {
      ...headers,
      Authorization: `AWS4-HMAC-SHA256 Credential=${this.config.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    };
  }

  async upload(input: UploadObjectInput): Promise<UploadObjectResult> {
    const checksum = sha256Hex(input.body);
    const url = `https://${this.host()}/${this.config.bucket}/${input.key.replace(/^\/+/, "")}`;
    const headers = this.signHeaders("PUT", input.key, checksum, input.contentType);
    const response = await fetch(url, {
      method: "PUT",
      headers,
      body: new Uint8Array(input.body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`R2 upload failed (${response.status})`);
    return { key: input.key, checksum, sizeBytes: input.body.byteLength };
  }

  async read(key: string): Promise<Buffer> {
    const url = `https://${this.host()}/${this.config.bucket}/${key.replace(/^\/+/, "")}`;
    const headers = this.signHeaders("GET", key, sha256Hex(""));
    const response = await fetch(url, { method: "GET", headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`R2 read failed (${response.status})`);
    return Buffer.from(await response.arrayBuffer());
  }

  async getSignedUrl(key: string, options?: SignedUrlOptions): Promise<string> {
    const expires = Math.min(Math.max(options?.expiresInSeconds ?? 300, 60), 3600);
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const scope = `${dateStamp}/auto/s3/aws4_request`;
    const canonicalUri = `/${this.config.bucket}/${key.replace(/^\/+/, "")}`;
    const query = new URLSearchParams({
      "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
      "X-Amz-Credential": `${this.config.accessKeyId}/${scope}`,
      "X-Amz-Date": amzDate,
      "X-Amz-Expires": String(expires),
      "X-Amz-SignedHeaders": "host",
    });
    if (options?.fileName) {
      const disp = options.disposition ?? "attachment";
      query.set("response-content-disposition", `${disp}; filename="${options.fileName.replace(/"/g, "")}"`);
    }
    const sortedQuery = Array.from(query.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");
    const canonicalRequest = ["GET", canonicalUri, sortedQuery, `host:${this.host()}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
    const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
    const signature = createHmac("sha256", signingKey(this.config.secretAccessKey, dateStamp))
      .update(stringToSign)
      .digest("hex");
    return `https://${this.host()}${canonicalUri}?${sortedQuery}&X-Amz-Signature=${signature}`;
  }

  async delete(key: string): Promise<void> {
    const url = `https://${this.host()}/${this.config.bucket}/${key.replace(/^\/+/, "")}`;
    const headers = this.signHeaders("DELETE", key, sha256Hex(""));
    const response = await fetch(url, { method: "DELETE", headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok && response.status !== 404) throw new Error(`R2 delete failed (${response.status})`);
  }
}
