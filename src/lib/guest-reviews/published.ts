/**
 * The published reviews a property page shows.
 *
 * Its own reader rather than the admin store's, because the two want opposite things from
 * a cache. The store never caches: a stale file written back would lose a newer one. A page
 * should cache: it renders on every visit and the file changes a few times a month. So this
 * fetch is kept for an hour and tagged, and publishing or declining in the admin revalidates
 * the tag, which shows a decision at once.
 *
 * A store that is not configured, or a fetch that fails, renders no reviews rather than a
 * broken page, and says so in the server log: an empty section is the honest rendering of
 * "we could not read them", and the log is where the missing source is announced.
 *
 * Node only.
 */

import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  GUEST_REVIEWS_TAG,
  type GuestReview,
  type GuestReviewFile,
} from "./types";

const REPO = process.env.CRM_REPO ?? "agentsiam/agentsiam-consulting";
const BRANCH = process.env.CRM_BRANCH ?? "main";
const TOKEN = process.env.CRM_GITHUB_TOKEN ?? "";
const LOCAL = process.env.CRM_LOCAL_PATH ?? "";
const FILE = "as-operations/guest-reviews/guest-reviews.json";

async function readAll(): Promise<GuestReview[]> {
  try {
    if (TOKEN) {
      const response = await fetch(
        `https://api.github.com/repos/${REPO}/contents/${FILE}?ref=${encodeURIComponent(BRANCH)}`,
        {
          headers: {
            Authorization: `Bearer ${TOKEN}`,
            Accept: "application/vnd.github.raw+json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
          next: { revalidate: 3600, tags: [GUEST_REVIEWS_TAG] },
        },
      );
      if (response.status === 404) return [];
      if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
      return ((await response.json()) as GuestReviewFile).reviews ?? [];
    }
    if (LOCAL) {
      const text = await readFile(resolve(/* turbopackIgnore: true */ join(LOCAL, FILE)), "utf8");
      return (JSON.parse(text) as GuestReviewFile).reviews ?? [];
    }
    console.warn("[guest-reviews] The document store is not configured, so no reviews are shown.");
    return [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    console.error("[guest-reviews] Could not read the published reviews:", error);
    return [];
  }
}

/** Published reviews for one property, newest first. */
export async function publishedReviews(property: string): Promise<GuestReview[]> {
  const all = await readAll();
  return all
    .filter((review) => review.property === property && review.status === "published")
    .sort((a, b) => (b.submittedOn < a.submittedOn ? -1 : b.submittedOn > a.submittedOn ? 1 : 0));
}

/** The average of published ratings to one decimal, the way most sites print their own. */
export function averageRating(reviews: GuestReview[]): string | null {
  if (reviews.length === 0) return null;
  const sum = reviews.reduce((total, review) => total + review.rating, 0);
  return (Math.round((sum / reviews.length) * 10) / 10).toFixed(1);
}
