import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { heroDataUri } from "@/lib/og-hero";
import { CARD_SIZE, CARD_TYPE, cardStaticParams, photoCard } from "@/lib/og-photo-card";

/** The share card for the family houses page: its own eyebrow and h1, in English. */

export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return cardStaticParams();
}
export const alt = "Family houses in Chiang Mai, by the month or the school term. AgentSiam.";

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });
  const t = getDictionary("en");
  const photo = await heroDataUri("heroes", ["family-school-bag."]);
  return photoCard({ photo, eyebrow: t.famEyebrow, title: t.famH1 });
}
