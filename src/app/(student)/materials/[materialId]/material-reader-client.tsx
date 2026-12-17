"use client";

import { useEffect, useState } from "react";
import { Bookmark, Check, Download, HardDriveDownload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/utils/api-client";

const OFFLINE_CACHE_NAME = "ethiolearn-offline-materials-v1";

export function MaterialReaderClient({
  materialId,
  hasFile,
  canAccessFile,
  isAuthenticated,
  initialBookmarked,
}: {
  materialId: string;
  hasFile: boolean;
  canAccessFile: boolean;
  isAuthenticated: boolean;
  initialBookmarked: boolean;
}) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [bookmarkPending, setBookmarkPending] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [offlinePending, setOfflinePending] = useState(false);

  const previewUrl = `/api/v1/materials/${materialId}/download?disposition=inline`;
  const downloadUrl = `/api/v1/materials/${materialId}/download?disposition=attachment`;

  useEffect(() => {
    if (typeof window === "undefined" || !("caches" in window)) return;
    void window.caches
      .open(OFFLINE_CACHE_NAME)
      .then((cache) => cache.match(downloadUrl))
      .then((match) => {
        if (match) setOfflineSaved(true);
      })
      .catch(() => undefined);
  }, [downloadUrl]);

  async function toggleBookmark() {
    if (!isAuthenticated) {
      toast.error("Please sign in to bookmark materials");
      return;
    }
    setBookmarkPending(true);
    try {
      const res = await apiFetch<{ bookmarked: boolean }>(`/api/v1/materials/${materialId}/bookmark`, {
        method: "POST",
      });
      setBookmarked(res.bookmarked);
      toast.success(res.bookmarked ? "Added to bookmarks" : "Removed from bookmarks");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update bookmark");
    } finally {
      setBookmarkPending(false);
    }
  }

  async function saveOffline() {
    if (typeof window === "undefined" || !("caches" in window)) {
      toast.error("Offline caching is not supported in this browser");
      return;
    }
    setOfflinePending(true);
    try {
      const cache = await window.caches.open(OFFLINE_CACHE_NAME);
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error("Failed to download PDF for offline use");
      await cache.put(downloadUrl, response);
      setOfflineSaved(true);
      toast.success("Saved for offline reading in this browser");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Offline save failed");
    } finally {
      setOfflinePending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {hasFile && canAccessFile ? (
          <>
            <a href={downloadUrl}>
              <Button size="sm">
                <Download className="mr-1.5 h-4 w-4" />
                Download PDF
              </Button>
            </a>
            <Button variant="secondary" size="sm" onClick={saveOffline} disabled={offlinePending}>
              {offlineSaved ? <Check className="mr-1.5 h-4 w-4" /> : <HardDriveDownload className="mr-1.5 h-4 w-4" />}
              {offlineSaved ? "Saved offline" : offlinePending ? "Saving…" : "Save for offline"}
            </Button>
          </>
        ) : null}
        <Button variant="secondary" size="sm" onClick={toggleBookmark} disabled={bookmarkPending}>
          <Bookmark className={`mr-1.5 h-4 w-4 ${bookmarked ? "fill-brand-700 text-brand-700" : ""}`} />
          {bookmarked ? "Bookmarked" : "Bookmark"}
        </Button>
      </div>

      {hasFile && canAccessFile ? (
        <div className="overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]">
          <iframe
            src={previewUrl}
            title="PDF resource preview"
            className="h-[70vh] w-full"
          />
        </div>
      ) : null}
    </div>
  );
}
