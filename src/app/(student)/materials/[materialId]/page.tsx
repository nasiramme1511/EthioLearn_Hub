import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getMaterialDetail } from "@/modules/learning";
import { FEATURE_KEYS, getEntitlements } from "@/modules/subscriptions/services/entitlement-service";
import { MaterialReaderClient } from "./material-reader-client";

export const metadata: Metadata = {
  title: "Material Viewer",
};

export default async function MaterialDetailPage({
  params,
}: {
  params: Promise<{ materialId: string }>;
}) {
  const { materialId } = await params;
  const auth = await getAuthContext();

  let material;
  try {
    material = await getMaterialDetail(materialId, auth?.userId ?? null);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  const entitlements = await getEntitlements(auth?.userId ?? null);
  const canAccessFile = !material.isPremium || Boolean(entitlements.features[FEATURE_KEYS.premiumMaterials]?.enabled);
  const file = material.files[0];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/materials"
          className="inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-sm font-medium app-text-secondary transition-colors hover:text-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          ← All study materials
        </Link>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Badge variant="brand">{material.type.replaceAll("_", " ")}</Badge>
          <Badge variant="neutral">{material.category}</Badge>
          {material.isPremium ? (
            <Badge variant="amber"><LockKeyhole className="mr-1 h-3 w-3" />Premium</Badge>
          ) : (
            <Badge>Free</Badge>
          )}
          {material.course ? <Badge variant="blue">{material.course.code}</Badge> : null}
        </div>
        <h1 className="text-2xl font-bold tracking-tight app-text sm:text-3xl">{material.title}</h1>
        <p className="text-sm app-text-secondary">
          {material.university.name}
          {material.department ? ` · ${material.department.name}` : ""}
          {material.course ? ` · ${material.course.title}` : ""}
          {material.academicYear ? ` · ${material.academicYear}` : ""}
        </p>
        {material.description ? <p className="text-sm app-text">{material.description}</p> : null}
      </div>

      {!canAccessFile ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="font-semibold app-text">Premium subscription required</p>
              <p className="text-sm app-text-secondary">
                This resource is included in the Premium plan. Upgrade to preview and download the PDF.
              </p>
            </div>
            <Link href={auth ? "/pricing" : `/login?callbackUrl=${encodeURIComponent(`/materials/${material.id}`)}`}>
              <Button>{auth ? "View plans" : "Sign in"}</Button>
            </Link>
          </CardContent>
        </Card>
      ) : !file ? (
        <Card>
          <CardContent className="p-6 text-sm text-ink-600">
            No PDF file has been uploaded for this resource yet.
          </CardContent>
        </Card>
      ) : null}

      <MaterialReaderClient
        materialId={material.id}
        hasFile={Boolean(file)}
        canAccessFile={canAccessFile}
        isAuthenticated={Boolean(auth)}
        initialBookmarked={material.bookmarked}
      />
    </div>
  );
}
