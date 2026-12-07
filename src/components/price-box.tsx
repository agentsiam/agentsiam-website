import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { nightlyPriceLabel, stayNote, type Property } from "@/lib/property";

/**
 * The price at the top of a property page's enquiry panel, where Lodgify's pages keep it:
 * beside the thing a guest does next, never in the facts row among the bed counts.
 *
 * The nightly figure is the large thing, with "per night" and the minimum stay under it.
 * A house let by the month adds the real price, the full month, on its own line; that is
 * the one place the monthly figure is shown. No figure reads "Price on request".
 */
export function PriceBox({
  t,
  property,
  locale,
}: {
  t: Dictionary;
  property: Property;
  locale: Locale;
}) {
  const money = new Intl.NumberFormat(
    locale === "th" ? "th-TH-u-ca-gregory" : locale === "zh" ? "zh-Hans" : "en-GB",
    { maximumFractionDigits: 0 },
  );
  const price = nightlyPriceLabel(t, property, money);
  const note = stayNote(t, property);

  return (
    <div className="mb-5 border-b border-hairline pb-5">
      {price !== null ? (
        <p className="text-[14px] text-muted">
          {price.from}{" "}
          <span className="font-display text-[26px] font-bold tracking-[-0.02em] text-text">
            {price.amount}
          </span>
        </p>
      ) : (
        <p className="font-display text-xl font-bold tracking-[-0.015em]">{t.priceOnRequest}</p>
      )}
      {note ? <p className="mt-0.5 text-[13.5px] text-muted">{note}</p> : null}
      {property.monthlyPrice !== undefined ? (
        <p className="mt-2 text-[14.5px] font-semibold">
          {property.currency}&nbsp;{money.format(property.monthlyPrice)} {t.forFullMonth}
        </p>
      ) : null}
    </div>
  );
}
