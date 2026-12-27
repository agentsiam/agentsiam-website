import { PagePhotoControls } from "@/components/admin/page-photo-controls";
import { poolPhotoUrl } from "@/lib/admin/routes";

/** HEIC and HEIF, the iPhone's formats. The same test as isHeic in the store, written here so
 * this component never imports the store. */
const HEIC = /\.hei[cf]$/i;

/** How many photos show before the rest are folded away: one row on a wide screen. */
const FIRST = 6;

/**
 * A pool property's photos as a grid of thumbnails, each opening the large copy in a new tab.
 *
 * Plain img rather than next/image on purpose: the photos come through a signed-in route,
 * and the image optimiser fetches without the person's cookie, so it would be refused. The
 * route resizes them itself.
 *
 * A house with a page shows two groups, the ones guests see, in the page's order, and the rest.
 * `onPage` is null for a house without one. `never` holds the ones tagged never to be used.
 */
export function PoolPhotos({
  propertyId,
  names,
  onPage,
  never,
}: {
  propertyId: string;
  names: string[];
  onPage: string[] | null;
  never: Record<string, string>;
}) {
  if (names.length === 0) {
    return (
      <p className="mt-2 text-sm text-muted">
        No photos saved for this property yet. They go in property-pool-photos/{propertyId}/ in
        the document store.
      </p>
    );
  }
  const tile = (name: string, index: number, on: boolean) => (
    <li key={name} className="has-[input]:col-span-2">
      <a
        href={poolPhotoUrl(propertyId, name, 1600)}
        target="_blank"
        rel="noreferrer"
        className="block overflow-hidden rounded-box bg-surface-2"
        title={
          HEIC.test(name)
            ? `${name}: an iPhone HEIC photo. Safari and Preview show it; other browsers download it.`
            : name
        }
      >
        {HEIC.test(name) ? (
          // No thumbnail can be made from a HEIC photo, and most browsers cannot show one,
          // so the tile names it instead of showing a broken picture.
          <span className="flex aspect-square w-full flex-col items-center justify-center p-2 text-center text-xs text-muted">
            <span className="font-semibold">HEIC</span>
            <span className="mt-1 break-all">{name}</span>
          </span>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- see the comment above */}
            <img
              src={poolPhotoUrl(propertyId, name, 240)}
              alt={`${propertyId} photo ${name}`}
              loading="lazy"
              className="aspect-square w-full object-cover transition-transform duration-150 hover:scale-105"
            />
          </>
        )}
      </a>
      {onPage === null || HEIC.test(name) ? null : !on && never[name] ? (
        <p className="mt-1 text-xs text-muted">Never used: {never[name]}</p>
      ) : (
        <PagePhotoControls propertyId={propertyId} file={name} on={on} first={index === 0} />
      )}
    </li>
  );
  const grid = "grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6";
  // The first row shows the house; the rest open on a tap. All fifty in a grid pushed the
  // form, the part that is worked, more than a thousand pixels down.
  const group = (shown: string[], on: boolean) => (
    <>
      <ul className={`mt-3 ${grid}`}>{shown.slice(0, FIRST).map((name, index) => tile(name, index, on))}</ul>
      {shown.length > FIRST ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            All {shown.length} photos
          </summary>
          <ul className={`mt-2 ${grid}`}>{shown.slice(FIRST).map((name, index) => tile(name, FIRST + index, on))}</ul>
        </details>
      ) : null}
    </>
  );
  if (onPage === null) return group(names, false);
  const others = names.filter((name) => !onPage.includes(name));
  return (
    <>
      <h3 className="mt-3 text-sm font-semibold text-text">On agentsiam.com ({onPage.length})</h3>
      <p className="mt-1 text-xs text-muted">Guests see these, in this order. A change here is on the page within the hour.</p>
      {group(onPage, true)}
      {others.length > 0 ? (
        <>
          <h3 className="mt-5 text-sm font-semibold text-text">Not on the page ({others.length})</h3>
          <p className="mt-1 text-xs text-muted">Add one only when the owner agreed to us using it.</p>
          {group(others, false)}
        </>
      ) : null}
    </>
  );
}
