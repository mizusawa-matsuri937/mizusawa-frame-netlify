import { headers } from "next/headers";

export async function absoluteSiteUrl(path: string): Promise<string> {
  if (/^https?:\/\//.test(path)) return path;
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return new URL(path, `${protocol}://${host}`).toString();
}
