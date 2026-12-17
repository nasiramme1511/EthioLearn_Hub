import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/context";
import { FEATURE_KEYS } from "@/modules/subscriptions/domain/entitlements";
import { getEntitlements } from "@/modules/subscriptions/services/entitlement-service";
import { AssistantClient } from "./assistant-client";

export const metadata = { title: "AI Study Assistant" };

export default async function AssistantPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/ai")}`);
  const entitlements = await getEntitlements(auth.userId);
  const feature = entitlements.features[FEATURE_KEYS.aiMessagesPerDay];
  const featureLimit = feature?.limit ?? 0;
  const used = entitlements.used[FEATURE_KEYS.aiMessagesPerDay] ?? 0;
  const enabled = process.env.AI_ENABLED === "true" && Boolean(feature?.enabled);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">AI study assistant</h1>
        <p className="mt-1 text-sm text-ink-600">
          Get explanations, step-by-step help, study recommendations, original practice, and summaries of material you provide.
        </p>
      </header>
      {!enabled ? (
        <Card>
          <CardHeader><CardTitle>Assistant unavailable</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-ink-600">
              {process.env.AI_ENABLED === "true"
                ? "AI assistance is not included in your current plan."
                : "The platform operator has not enabled the optional AI provider."}
            </p>
            <Link href="/pricing"><Button variant="secondary">View plans</Button></Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="text-xs text-ink-600">
            Daily AI allowance: {featureLimit === null ? "unlimited" : `${Math.max(0, featureLimit - used)} of ${featureLimit} remaining`}.
          </p>
          <AssistantClient conversationLimitReached={featureLimit !== null && used >= featureLimit} />
        </>
      )}
    </div>
  );
}
