import { verifyRequestOrigin } from "@netlify/identity";

export function verifyWriteRequest(request: Request): Response | null {
  if (process.env.NODE_ENV !== "production" && !request.headers.get("origin")) return null;
  try {
    verifyRequestOrigin(request);
    return null;
  } catch {
    return Response.json({ error: "请求来源无效" }, { status: 403 });
  }
}
