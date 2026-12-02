import { redirect } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, XCircle, ShieldCheck } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { isR2Configured } from "@/lib/env";
import { getDb } from "@/lib/db/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/components/settings/sign-out-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const databaseReady = Boolean(await getDb());

  const services = [
    {
      name: "Cloudflare D1",
      detail: "Accounts, sessions, file metadata and albums",
      ok: databaseReady,
    },
    {
      name: "Password auth",
      detail: "Salted PBKDF2 hashes with HttpOnly database sessions",
      ok: databaseReady,
    },
    {
      name: "Cloudflare R2",
      detail: "Private bucket for originals and thumbnails",
      ok: isR2Configured,
    },
  ];

  return (
    <div className="max-w-3xl">
      <header className="mb-6">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink sm:text-[26px]">
          Settings
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          Your account, security and connected infrastructure.
        </p>
      </header>

      <div className="space-y-4">
        <Card className="p-5">
          <h2 className="text-[13px] font-medium uppercase tracking-[0.12em] text-faint">
            Account
          </h2>
          <div className="mt-4 flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-full bg-surface-3 text-[15px] font-medium uppercase text-ink-soft">
              {ctx.displayName.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium text-ink">
                {ctx.displayName}
              </p>
              <p className="truncate text-[12px] text-muted">{ctx.email}</p>
            </div>
            {ctx.demo ? (
              <span className="ml-auto rounded-md border border-warning/25 bg-warning/10 px-2 py-1 text-[10.5px] text-warning">
                Demo workspace
              </span>
            ) : null}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {!ctx.demo ? (
              <Link href="/reset-password">
                <Button variant="secondary" size="sm">
                  Change password
                </Button>
              </Link>
            ) : null}
            <SignOutButton />
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-[13px] font-medium uppercase tracking-[0.12em] text-faint">
            Connected services
          </h2>
          <div className="mt-4 divide-y divide-line">
            {services.map((service) => (
              <div
                key={service.name}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-[13px] text-ink-soft">{service.name}</p>
                  <p className="mt-0.5 text-[11.5px] text-faint">
                    {service.detail}
                  </p>
                </div>
                <span
                  className={`flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[10.5px] ${
                    service.ok
                      ? "bg-positive/10 text-positive"
                      : "bg-surface-3 text-muted"
                  }`}
                >
                  {service.ok ? (
                    <CheckCircle2 className="size-3" />
                  ) : (
                    <XCircle className="size-3" />
                  )}
                  {service.ok ? "Connected" : "Not configured"}
                </span>
              </div>
            ))}
          </div>
          {!isR2Configured ? (
            <p className="mt-4 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-[11.5px] leading-relaxed text-muted">
              Uploads and downloads stay disabled until the R2 secrets are set on
              the Worker. The README has the exact commands.
            </p>
          ) : null}
        </Card>

        <Card className="p-5">
          <h2 className="text-[13px] font-medium uppercase tracking-[0.12em] text-faint">
            Security
          </h2>
          <div className="mt-4 flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-4 text-positive" />
            <div className="space-y-2 text-[12px] leading-relaxed text-muted">
              <p>
                Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes. Session
                cookies are HttpOnly, SameSite=Lax, and backed by D1 — the token
                itself is never stored, only its SHA-256 hash.
              </p>
              <p>
                Every query is filtered by the signed-in account, taken from the
                session server-side. Files live in a private bucket; previews and
                downloads use signed URLs that expire in minutes. R2 credentials
                never reach the browser.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
