"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const MIN_PASSWORD = 10;

/** Signed-in password change. The current password is always required. */
export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (password !== confirm) {
      setError("Those passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword: password }),
      });
      const data = (await res.json().catch(() => null)) as
        | { error?: string }
        | null;
      setBusy(false);
      if (!res.ok) {
        setError(
          res.status === 401 && data?.error === "Not authenticated"
            ? "Please sign in again to change your password."
            : data?.error ?? "Could not update the password.",
        );
        return;
      }
      setDone(true);
    } catch {
      setBusy(false);
      setError("Network error. Check your connection and try again.");
    }
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-2xl border border-positive/25 bg-positive/10 text-positive">
          <Lock className="size-5" />
        </div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
          Password updated
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          Other sessions were signed out. This browser stays signed in.
        </p>
        <Link href="/settings" className="mt-6 inline-block">
          <Button variant="secondary">Back to settings</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">
        Change your password
      </h1>
      <p className="mt-1.5 text-[13.5px] text-muted">
        Choose something strong you haven&apos;t used before.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <Label htmlFor="current">Current password</Label>
          <Input
            id="current"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            icon={<Lock className="size-4" />}
          />
        </div>
        <div>
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={<Lock className="size-4" />}
          />
        </div>
        <div>
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            icon={<Lock className="size-4" />}
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/8 px-3 py-2 text-[12.5px] text-danger"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Update password
        </Button>
        <Link
          href="/settings"
          className="block text-center text-[12.5px] text-muted hover:text-ink"
        >
          Cancel
        </Link>
      </form>
    </div>
  );
}
