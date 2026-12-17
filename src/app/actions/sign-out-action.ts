"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/auth";

/**
 * Clears the Auth.js session without letting Auth.js build the redirect from
 * `AUTH_URL`, then performs a relative Next.js redirect so sign-out always
 * returns to the homepage on the origin the user is actually browsing.
 */
export async function signOutAction() {
  await signOut({ redirect: false });
  redirect("/");
}
