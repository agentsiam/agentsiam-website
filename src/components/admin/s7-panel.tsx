import Link from "next/link";
import { adminLeadPath, adminPropertyPath } from "@/lib/admin/routes";
import type { S7Step } from "@/lib/admin/s7-steps";

/**
 * Where each renter introduction with one owner lead or partner stands, the same on both pages:
 * what the next message to them has to close, for each renter their houses were offered to.
 */
export function S7Panel({ steps, who }: { steps: S7Step[]; who: "owner" | "partner" }) {
  if (steps.length === 0) return null;
  return (
    <section className="mt-4 rounded-panel border border-hairline bg-surface p-4">
      <h2 className="text-sm font-semibold text-text">Renter introductions</h2>
      <p className="mt-1 text-xs text-muted">
        What the next message to this {who} has to close, for each renter their houses were offered to.
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {steps.map((step) => (
          <li key={`${step.propertyId}-${step.renterId}`} className={step.open ? "text-text" : "text-muted"}>
            <Link href={adminPropertyPath(step.propertyId)} className="font-semibold text-primary hover:underline">
              {step.propertyId}
            </Link>{" "}
            for{" "}
            <Link href={adminLeadPath(step.renterId)} className="font-semibold text-primary hover:underline">
              {step.renterId}
            </Link>
            : <span className={step.kind === "not on shortlist" ? "font-semibold text-deep-red" : ""}>{step.says}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
