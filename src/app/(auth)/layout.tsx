import Link from "next/link";
import { CloudMark, Logo } from "@/components/brand/logo";
import { ShieldCheck, Lock, HardDrive } from "lucide-react";

const pillars = [
  {
    icon: Lock,
    title: "Private by default",
    body: "Your bucket is never public. Every view and download is a short-lived signed URL.",
  },
  {
    icon: ShieldCheck,
    title: "Yours alone",
    body: "Every query is scoped to your account from the server-side session — no shared tenancy.",
  },
  {
    icon: HardDrive,
    title: "Built for 30,000+ files",
    body: "Cursor pagination, lazy loading and direct-to-cloud uploads keep it fast.",
  },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Narrative panel */}
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.55]"
          style={{
            background:
              "radial-gradient(120% 80% at 15% 0%, rgba(139,149,255,0.14), transparent 55%), radial-gradient(90% 70% at 90% 100%, rgba(74,222,128,0.07), transparent 60%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />

        <div className="relative">
          <Link href="/">
            <Logo />
          </Link>
        </div>

        <div className="relative max-w-md">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-accent/80">
            Personal cloud
          </p>
          <h1 className="mt-4 text-balance text-[34px] font-semibold leading-[1.12] tracking-[-0.03em] text-ink">
            Your memories, finally
            <br />
            in one safe place.
          </h1>
          <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-muted">
            Upload once from any device. Verify it. Then clear space on your
            phone with total confidence.
          </p>

          <ul className="mt-10 space-y-5">
            {pillars.map((p) => (
              <li key={p.title} className="flex gap-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-accent">
                  <p.icon className="size-4" />
                </span>
                <div>
                  <p className="text-[13px] font-medium text-ink-soft">{p.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-faint">
                    {p.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-[11.5px] text-faint">
          <CloudMark className="size-6 rounded-md" />
          Cloudflare R2 · D1 · Workers
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col px-5 py-8 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between lg:hidden">
          <Link href="/">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[380px] animate-fade-up">{children}</div>
        </div>
        <p className="text-center text-[11px] text-faint lg:text-left">
          © {new Date().getFullYear()} MY CLOUD · Private personal storage
        </p>
      </main>
    </div>
  );
}
