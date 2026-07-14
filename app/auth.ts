import { getUser, type User } from "@netlify/identity";
import { emailIsAllowed, hashEmail } from "./lib/auth-core";
import { runtimeEnv } from "./lib/runtime-env";

export type ArchiveUser = {
  id: string;
  displayName: string;
  email: string;
};

function normalizedUser(user: User | null): ArchiveUser | null {
  if (!user?.email) return null;
  return {
    id: user.id,
    displayName: user.name ?? user.email,
    email: user.email,
  };
}

export async function getArchiveUser(): Promise<ArchiveUser | null> {
  const identityUser = normalizedUser(await getUser());
  if (identityUser) return identityUser;

  const localEmail = process.env.NODE_ENV !== "production" ? runtimeEnv("LOCAL_AUTH_EMAIL")?.trim() : undefined;
  if (!localEmail) return null;
  return { id: "local-development", displayName: localEmail, email: localEmail };
}

export async function getUserKey(user: ArchiveUser): Promise<string> {
  return hashEmail(user.email);
}

export async function isSiteOwner(user: ArchiveUser | null): Promise<boolean> {
  if (!user) return false;
  return emailIsAllowed(user.email, runtimeEnv("SITE_OWNER_EMAILS") ?? "");
}
