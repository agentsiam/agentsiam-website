import Link from "next/link";
import { adminLeadPath, adminPropertyPath } from "@/lib/admin/routes";
import type { S7Step } from "@/lib/admin/s7-steps";

/**
 * Where each renter introduction with one owner lead or partner stands, the same on both pages:
 * what the next message to them has to close, for each renter their houses were offered to. What
 * is still open is listed; what has ended is folded under it.
 */
export function S7Panel({ steps, who }: { steps: S7Step[]; who: "owner" | "partner" }) {
  if (steps.length === 0) return null;
  const open = steps.filter((step) => step.open);
  const ended = steps.filter((step) => !step.open);
  const list = (some: S7Step[]) => (
    <ul className="divide-y divide-hairline text-sm">
      {some.map((step) => (
        <li key={`${step.propertyId}-${step.renterId}`} className={`py-2.5 ${step.open ? "text-text" : "text-muted"}`}>
          <Link href={adminPropertyPath(step.propertyId)} className="font-semibold text-primary hover:underline">
            {step.propertyId}
          </Link>{" "}
          for{" "}
          <Link href={adminLeadPath(step.renterId)} className="font-semibold text-primary hover:underline">
            {step.renterId}
          </Link>
          <span className={`block ${step.kind === "not on shortlist" ? "font-semibold text-deep-red" : ""}`}>{step.says}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="mt-4 rounded-panel border border-hairline bg-bg p-5">
      <h2 className="text-sm font-semibold text-text">Renter introductions</h2>
      {open.length > 0 ? (
        <>
          <p className="mt-1 text-xs text-muted">What the next message to this {who} has to close.</p>
          {list(open)}
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">Nothing to ask this {who} now.</p>
      )}
      {ended.length > 0 ? (
        <details className={open.length > 0 ? "border-t border-hairline pt-3" : "mt-2"}>
          <summary className="cursor-pointer text-xs font-semibold text-primary">{ended.length} ended</summary>
          {list(ended)}
        </details>
      ) : null}
    </section>
  );
}
