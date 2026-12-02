/**
 * Duplicate detection fingerprint.
 *
 * Hashing a 5 GB video fully in the browser would stall the upload, so we hash
 * the size plus the first and last 1 MiB of the file. That is effectively
 * collision-free for real media libraries while staying instant.
 */
const SAMPLE = 1024 * 1024;

export async function fingerprint(file: File): Promise<string> {
  const parts: BlobPart[] = [file.slice(0, SAMPLE)];
  if (file.size > SAMPLE * 2) {
    parts.push(file.slice(Math.floor(file.size / 2), Math.floor(file.size / 2) + SAMPLE));
  }
  if (file.size > SAMPLE) {
    parts.push(file.slice(Math.max(0, file.size - SAMPLE)));
  }

  const buffer = await new Blob(parts).arrayBuffer();

  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `${file.size}-${hex}`;
  }

  // Very old browsers: deterministic fallback (no crypto.subtle).
  let h1 = 0x811c9dc5;
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i]!;
    h1 = Math.imul(h1, 0x01000193);
  }
  return `${file.size}-${(h1 >>> 0).toString(16)}`;
}
