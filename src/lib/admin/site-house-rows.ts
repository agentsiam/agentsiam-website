import { SITE_HOUSE_ROWS } from "./site-house-rows.generated";

/** The pool row of each listed house, by its address. */
export const SITE_HOUSE_POOL_ROWS: Record<string, string> = Object.fromEntries(
  Object.entries(SITE_HOUSE_ROWS).map(([slug, one]) => [slug, one.row]),
);
