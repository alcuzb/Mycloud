"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Lock, ArrowRight, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"password" | "demo" | null>(null);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("password");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(data?.error ?? "Could not sign in. Please try again.");
        setBusy(null);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
      setBusy(null);
    }
  }

  async function enterDemo() {
    setBusy("demo");
    const res = await fetch("/api/demo/enter", { method: "POST" });
    if (res.ok) {
      router.replace("/dashboard");
      router.refresh();
    } else {
      setError("The demo workspace is unavailable on this deployment.");
      setBusy(null);
    }
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">
        Welcome back
      </h1>
      <p className="mt-1.5 text-[13.5px] text-muted">
        Sign in to open your private library.
      </p>

      <form onSubmit={signIn} className="mt-8 space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            icon={<Mail className="size-4" />}
          />
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={<Lock className="size-4" />}
          />
          <div className="mt-2 text-right">
            <Link
              href="/forgot-password"
              className="text-[12px] text-muted transition hover:text-ink"
            >
              Forgot password?
            </Link>
          </div>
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

        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={busy === "password"}
        >
          Sign in
          <ArrowRight className="size-4" />
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[10.5px] uppercase tracking-[0.16em] text-faint">
          or
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        onClick={enterDemo}
        loading={busy === "demo"}
        icon={<Sparkles className="size-4 text-accent" />}
      >
        Explore demo workspace
      </Button>
      <p className="mt-2 text-center text-[11.5px] leading-relaxed text-faint">
        Sample library only — not your files, and uploads stay disabled.
      </p>

      <p className="mt-8 text-center text-[13px] text-muted">
        New to MY CLOUD?{" "}
        <Link
          href="/register"
          className="font-medium text-ink underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
