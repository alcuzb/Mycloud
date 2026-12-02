import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Minimal structural types for the D1 binding. Cloudflare's runtime provides
 * these; declaring them locally keeps the app buildable without pulling the
 * whole Workers type package into the Next.js type graph.
 */
export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: { duration?: number; changes?: number; last_row_id?: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(
    statements: D1PreparedStatement[],
  ): Promise<D1Result<T>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

/**
 * Returns the D1 binding for the current request, or null when the app is
 * running somewhere without a database (for example a bare `next build`).
 *
 * In development `initOpenNextCloudflareForDev()` (next.config.ts) supplies a
 * local SQLite-backed D1, so both environments use identical SQL.
 */
export async function getDb(): Promise<D1Database | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const db = (env as unknown as { DB?: D1Database }).DB;
    return db ?? null;
  } catch (error) {
    console.error("[my-cloud] D1 binding unavailable", error);
    return null;
  }
}

export async function requireDb(): Promise<D1Database> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db;
}

/** Generates a v4 UUID with the platform crypto implementation. */
export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
