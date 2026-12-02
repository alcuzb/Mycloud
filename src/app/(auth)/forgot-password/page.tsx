import Link from "next/link";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Password help" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <Link
        href="/login"
        className="mb-6 inline-flex items-center gap-1.5 text-[12.5px] text-muted transition hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        Back to sign in
      </Link>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">
        Forgot your password?
      </h1>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
        MY CLOUD does not send email yet, so there is no automatic reset link.
        Passwords are salted PBKDF2 hashes, which means nobody — including the
        server — can read yours back.
      </p>

      <div className="mt-6 space-y-3 text-[12.5px] leading-relaxed text-muted">
        <div className="flex gap-3 rounded-lg border border-line bg-surface-2 px-3.5 py-3">
          <KeyRound className="mt-0.5 size-4 shrink-0 text-accent" />
          <p>
            If you can still sign in, open{" "}
            <span className="text-ink-soft">Settings → Change password</span>.
          </p>
        </div>
        <div className="flex gap-3 rounded-lg border border-line bg-surface-2 px-3.5 py-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" />
          <p>
            If you are locked out, the vault owner can reset a password from the
            project folder with{" "}
            <code className="text-ink-soft">
              npm run auth:reset-password -- you@example.com
            </code>
            . The exact steps are in the README.
          </p>
        </div>
      </div>

      <Link href="/login" className="mt-7 block">
        <Button variant="secondary" className="w-full">
          Back to sign in
        </Button>
      </Link>
    </div>
  );
}
