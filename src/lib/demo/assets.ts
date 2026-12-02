import type { SignedAsset } from "@/lib/types";

/**
 * Demo workspace previews. These are local sample images shipped with the app —
 * clearly not the user's files and not a claim of real storage.
 */
const SAMPLES = [
  "/demo/sample-1.jpg",
  "/demo/sample-2.jpg",
  "/demo/sample-3.jpg",
  "/demo/sample-4.jpg",
  "/demo/sample-5.jpg",
  "/demo/sample-6.jpg",
];

export function demoAssets(id: string): SignedAsset {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum = (sum + id.charCodeAt(i) * (i + 3)) % 9973;
  const src = SAMPLES[sum % SAMPLES.length];
  const isVideo = id.startsWith("v");
  return {
    // Videos show their poster frame; the demo has no playable media.
    viewUrl: isVideo ? null : src,
    thumbUrl: src,
    downloadUrl: null,
  };
}
