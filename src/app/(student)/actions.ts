"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/auth/context";
import { markAllUserNotificationsRead } from "@/modules/notifications";

export async function markNotificationsReadAction() {
  const auth = await getAuthContext();
  if (!auth) return { ok: false as const };
  await markAllUserNotificationsRead(auth.userId);
  revalidatePath("/dashboard");
  revalidatePath("/results");
  return { ok: true as const };
}
