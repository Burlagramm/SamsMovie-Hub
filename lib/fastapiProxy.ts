import { NextResponse } from "next/server";

const FASTAPI_TIMEOUT_MS = 4500;

export async function proxyToFastApi(
  path: string,
  init?: RequestInit
): Promise<Response | null> {
  const baseUrl = process.env.FASTAPI_BASE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) return null;

  const target = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FASTAPI_TIMEOUT_MS);

  try {
    const res = await fetch(target, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "application/json";
    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: { "content-type": contentType },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
