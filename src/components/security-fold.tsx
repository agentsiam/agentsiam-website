import { Faq } from "@/components/faq";
import type { Dictionary } from "@/i18n";
import type { Property } from "@/lib/property";

/**
 * "Security and safety", one closed row under a house's "Good to know" list, for a notice such as
 * a camera: there before booking for whoever wants it, and not in everyone's way. It is the guest
 * questions' own row. A house with nothing to say here has no row.
 */
export function SecurityFold({ t, property }: { t: Dictionary; property: Property }) {
  const lines = (property.securityKeys ?? []).map((key) => t[key]);
  if (lines.length === 0) return null;
  return <Faq items={[{ q: t.securityTitle, a: lines.join(" ") }]} />;
}
