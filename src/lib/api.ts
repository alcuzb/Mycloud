import { NextResponse } from "next/server";

/** Never leak internals to the client. Log server-side, return a safe message. */
export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: { "cache-control": "no-store", ...(init?.headers ?? {}) },
  });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asString(value: unknown, max = 500): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

export function asStringArray(value: unknown, max = 500): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string")
    .slice(0, max);
}

export function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function safeError(context: string, error: unknown): string {
  console.error(`[my-cloud] ${context}`, error);
  return "Something went wrong. Please try again.";
}
