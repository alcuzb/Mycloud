"use client";

import { Info, Sparkles, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const PLANS = [
  {
    name: "Current",
    size: "10 GB",
    price: "Included",
    note: "Cloudflare R2 free tier",
    active: true,
  },
  {
    name: "Extended",
    size: "50 GB",
    price: "$2.50/mo",
    note: "Adds a second R2 bucket",
    active: false,
  },
  {
    name: "Archive",
    size: "250 GB",
    price: "$9/mo",
    note: "For long-term video libraries",
    active: false,
  },
];

export function UpgradeDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Expand your storage"
      description="MY CLOUD is built for additional storage providers. Billing isn't connected yet, so nothing here can be purchased."
      footer={<Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <div className="space-y-2">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
              plan.active ? "border-accent/30 bg-accent/[0.05]" : "border-line bg-surface-2"
            }`}
          >
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                {plan.name}
                {plan.active ? (
                  <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[9.5px] uppercase tracking-wide text-accent">
                    Active
                  </span>
                ) : null}
              </p>
              <p className="mt-0.5 text-[11px] text-faint">{plan.note}</p>
            </div>
            <div className="text-right">
              <p className="text-[12.5px] font-medium tabular-nums text-ink-soft">
                {plan.size}
              </p>
              <p className="text-[10.5px] text-faint">{plan.price}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-warning/20 bg-warning/[0.06] px-3 py-2.5">
        <Info className="mt-0.5 size-3.5 shrink-0 text-warning" />
        <p className="text-[11.5px] leading-relaxed text-muted">
          To enable upgrades, connect a payment provider (Stripe) and provision the
          additional R2 bucket described in the README. Until then this is
          informational — no payment is taken and no capacity is added.
        </p>
      </div>

      <div className="mt-4 flex justify-end">
        <Button disabled icon={<Sparkles className="size-4" />}>
          Upgrade (not available)
        </Button>
      </div>
    </Dialog>
  );
}
