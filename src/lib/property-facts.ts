import type { Dictionary } from "@/i18n";

/**
 * The public facts of a house AgentSiam does not manage, as its page shows them.
 *
 * The house's row in the CRM's property pool is the only place these are kept. This file holds
 * the shape, and nothing else, because it reaches the browser: the reading of a row is
 * src/lib/admin/public-facts.ts, and the values are in listed-houses.generated.ts. (Paul, 24/12/2026)
 */
export type BedKind = "king" | "queen" | "double" | "single" | "sofa" | "kingOrQueen" | "any";

export type PublicFacts = {
  type: "apartment" | "townhouse" | "house" | "villa";
  areaSlug: string;
  /** The public point, never the house. */
  lat: number;
  lng: number;
  bedrooms: number;
  bathrooms: number | null;
  maxGuests: number | null;
  minStay: number | null;
  fromPrice: number | null;
  monthlyPrice?: number;
  features: string[];
  beds: { count: number; kind: BedKind }[];
  privatePool: boolean;
  sizeSqm: number | null;
  nearby?: { labelKey: keyof Dictionary; mode: "walk" | "drive"; minutes: number; km: number }[];
  checkIn: string;
  checkOut: string;
};
