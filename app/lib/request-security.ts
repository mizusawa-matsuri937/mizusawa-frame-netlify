import { verifyRequestOrigin } from "@netlify/identity";
import { runtimeEnv } from "./runtime-env.ts";

function normalizedOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function allowedWriteOrigins(request: Request): string[] {
  const candidates = [
    new URL(request.url).origin,
    runtimeEnv("URL"),
    runtimeEnv("DEPLOY_URL"),
    runtimeEnv("DEPLOY_PRIME_URL"),
  ];
  return Array.from(new Set(candidates.map(normalizedOrigin).filter((origin): origin is string => Boolean(origin))));
}

export function verifyWriteRequest(request: Request): Response | null {
  if (process.env.NODE_ENV !== "production" && !request.headers.get("origin")) return null;
  try {
    verifyRequestOrigin(request, { allowedOrigins: allowedWriteOrigins(request) });
    return null;
  } catch {
    return Response.json({ error: "请求来源无效" }, { status: 403 });
  }
}
