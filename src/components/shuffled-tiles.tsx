"use client";

import { Children, useEffect, useState, type ReactNode } from "react";

/**
 * The homepage's property row: a fresh random pick on every load, and only as many tiles as
 * fit before the next section (Paul, 08/12/2026). Six from 900px up, where the grid is three
 * across; four between 640 and 900, where it is two across; three on a phone. The rest are a
 * click away on /properties, which the heading links to.
 *
 * The page is rendered ahead of time, so a shuffle on the server would be the same order for
 * every visitor until the next deploy. The shuffle therefore runs in the browser after
 * hydration. The server sends the first six in listing order, so the row is never empty
 * without JavaScript.
 */

const SHOWN = 6;

/**
 * Which widths show the tile at each position: three on a phone, four at two across. Each
 * wrapper is a grid so the tile inside still stretches to its row, as it did as a grid item.
 */
const VISIBILITY = [
  "grid",
  "grid",
  "grid",
  "hidden min-[640px]:grid",
  "hidden min-[900px]:grid",
  "hidden min-[900px]:grid",
];

function shuffled(count: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function ShuffledTiles({ children }: { children: ReactNode }) {
  const tiles = Children.toArray(children);
  const [order, setOrder] = useState<number[] | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Math.random cannot run during render without a hydration mismatch
    setOrder(shuffled(tiles.length));
  }, [tiles.length]);

  const picked = (order ?? tiles.map((_, i) => i)).slice(0, SHOWN);

  return (
    <>
      {picked.map((index, position) => (
        <div key={index} className={VISIBILITY[position]}>
          {tiles[index]}
        </div>
      ))}
    </>
  );
}
