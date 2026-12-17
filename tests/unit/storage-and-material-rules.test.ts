import os from "node:os";
import path from "node:path";
import { rm } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { LocalStorageProvider, resolveSafeStoragePath } from "@/lib/storage/local-storage";
import {
  buildMaterialStorageKey,
  MAX_MATERIAL_SIZE_BYTES,
  sanitizeFileName,
  validatePdfUpload,
} from "@/modules/learning/domain/material-rules";

describe("storage and PDF material rules", () => {
  it("prevents path traversal in local storage keys", () => {
    const root = "/tmp/ethiolearn-test-root";
    expect(() => resolveSafeStoragePath(root, "../../etc/passwd")).toThrow("Invalid storage key");
    expect(resolveSafeStoragePath(root, "universities/u1/materials/m1/v1-notes.pdf")).toBe(
      path.resolve(root, "universities/u1/materials/m1/v1-notes.pdf"),
    );
  });

  it("uploads, reads, and deletes files in LocalStorageProvider", async () => {
    const tmpRoot = path.join(os.tmpdir(), `ethiolearn-storage-${Date.now()}`);
    const provider = new LocalStorageProvider(tmpRoot);
    const pdf = Buffer.from("%PDF-1.4 sample content");
    const key = buildMaterialStorageKey("u1", "m1", 1, "notes.pdf");

    const uploaded = await provider.upload({ key, body: pdf, contentType: "application/pdf" });
    expect(uploaded.sizeBytes).toBe(pdf.byteLength);
    expect(uploaded.checksum).toHaveLength(64);

    const readBack = await provider.read(key);
    expect(readBack.equals(pdf)).toBe(true);

    await provider.delete(key);
    await rm(tmpRoot, { recursive: true, force: true });
  });

  it("validates PDF mime type, signature, size, and filename", () => {
    expect(sanitizeFileName("../bad/my notes?.txt")).toBe("my_notes_.txt.pdf");

    expect(() =>
      validatePdfUpload({
        fileName: "doc.exe",
        mimeType: "application/octet-stream",
        body: Buffer.from("%PDF-1.4"),
      }),
    ).toThrow("Only PDF files");

    expect(() =>
      validatePdfUpload({
        fileName: "fake.pdf",
        mimeType: "application/pdf",
        body: Buffer.from("NOT_A_PDF"),
      }),
    ).toThrow("valid PDF signature");

    expect(() =>
      validatePdfUpload({
        fileName: "huge.pdf",
        mimeType: "application/pdf",
        body: Buffer.alloc(MAX_MATERIAL_SIZE_BYTES + 1, 0x25),
      }),
    ).toThrow("25 MB");

    const valid = validatePdfUpload({
      fileName: "lecture-1.pdf",
      mimeType: "application/pdf",
      body: Buffer.from("%PDF-1.7 valid"),
    });
    expect(valid.safeFileName).toBe("lecture-1.pdf");
  });
});
