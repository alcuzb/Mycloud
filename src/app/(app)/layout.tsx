import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { isR2Configured, STORAGE_QUOTA_BYTES } from "@/lib/env";
import { stats } from "@/lib/library";
import { Sidebar } from "@/components/shell/sidebar";
import { MobileNav } from "@/components/shell/mobile-nav";
import { Topbar } from "@/components/shell/topbar";
import { UploadProvider } from "@/components/upload/upload-provider";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  let usage = { usedBytes: 0, quotaBytes: STORAGE_QUOTA_BYTES };
  try {
    const s = await stats(ctx);
    usage = {
      usedBytes: s.usedBytes,
      quotaBytes: s.quotaBytes || STORAGE_QUOTA_BYTES,
    };
  } catch {
    // Shell must render even if the stats query is unavailable.
  }

  return (
    <UploadProvider>
      <div className="min-h-dvh">
        <Sidebar
          usedBytes={usage.usedBytes}
          quotaBytes={usage.quotaBytes}
          displayName={ctx.displayName}
          email={ctx.email}
        />
        <div className="lg:pl-[248px]">
          <Topbar demo={ctx.demo} storageReady={isR2Configured} />
          <main className="mx-auto w-full max-w-[1500px] px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10">
            {children}
          </main>
        </div>
        <MobileNav />
      </div>
    </UploadProvider>
  );
}

export const metadata = {
  title: "Library",
};
