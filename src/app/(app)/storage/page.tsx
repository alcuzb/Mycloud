import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { stats } from "@/lib/library";
import { StorageManager } from "@/components/storage/storage-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Storage" };

export default async function StoragePage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const usage = await stats(ctx);

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink sm:text-[26px]">
          Storage
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          Real usage from your bucket — no inflated or invented capacity.
        </p>
      </header>

      <StorageManager usage={usage} />
    </div>
  );
}
