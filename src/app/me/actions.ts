"use server";

import { revalidatePath } from "next/cache";

import { deleteUserAndContent } from "@/lib/accounts";
import { signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkName } from "@/lib/names";
import { consume } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

export type NameState = { ok?: boolean; error?: string; value?: string };

/** Change the name other students see. */
export async function updateName(_prev: NameState, formData: FormData): Promise<NameState> {
  const user = await requireUser("/me");
  const value = String(formData.get("name") ?? "").slice(0, 100);

  const result = checkName(value, user.email);
  if (!result.ok) return { error: result.error, value };

  const limit = await consume(`name:${user.id}`, 10, 60 * 60);
  if (!limit.allowed) return { error: "You've changed your name a lot. Try again later.", value };

  await db.user.update({ where: { id: user.id }, data: { name: result.name } });
  revalidatePath("/me");
  return { ok: true, value: result.name };
}

/** Which notifications also arrive by email. Claims always do, so they aren't a setting. */
export async function updateEmailPrefs(formData: FormData): Promise<void> {
  const user = await requireUser("/me");
  await db.user.update({
    where: { id: user.id },
    data: {
      notifyOnMatch: formData.get("notifyOnMatch") === "on",
      notifyOnMessage: formData.get("notifyOnMessage") === "on",
    },
  });
  revalidatePath("/me");
}

/** Delete the signed-in account and everything attached to it — see lib/accounts. */
export async function deleteAccount(): Promise<void> {
  const user = await requireUser("/me");
  await deleteUserAndContent(user.id);
  // The session row went with the user; this clears the now-dangling cookie.
  await signOut({ redirectTo: "/?deleted=1" });
}
