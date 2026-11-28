"use client";

import { useEffect, useRef, useState } from "react";
import { basemap } from "@/components/results-map";

/**
 * The neighbourhood, drawn as a circle rather than a pin. The centre is the property's
 * public point, which is a few hundred metres from the house by design (see `lat` on the
 * Property type), so a pin there would claim a precision the page is not allowed to have.
 * A circle wide enough to hold both the point and the house says "somewhere in here",
 * which is the truth and the same thing Airbnb and Booking show before a booking.
 *
 * Leaflet is imported inside an effect, and only once the map is near the viewport: it
 * touches `window` on import and costs about 40KB gzipped, which a guest who never
 * scrolls this far should not pay. Dragging is off on touch screens, so a finger
 * scrolling the page past the map scrolls the page; the +/- control still zooms.
 */
export function AreaMap({
  lat,
  lng,
  label,
  radius = 600,
}: {
  lat: number;
  lng: number;
  label: string;
  radius?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near || !container.current) return;
    let cancelled = false;
    let remove = () => {};

    async function draw() {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !container.current) return;

      const touch = window.matchMedia("(pointer: coarse)").matches;
      const map = L.map(container.current, {
        center: [lat, lng],
        zoom: 15,
        scrollWheelZoom: false,
        dragging: !touch,
      });
      const base = basemap();
      L.tileLayer(base.url, { maxZoom: base.maxZoom, attribution: base.attribution }).addTo(map);

      // Colour from the design system's tokens, read off the page, never a hex here.
      const primary = getComputedStyle(document.documentElement)
        .getPropertyValue("--color-primary")
        .trim();
      const circle = L.circle([lat, lng], {
        radius,
        color: primary || "currentColor",
        weight: 2,
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(map);
      map.fitBounds(circle.getBounds(), { padding: [24, 24] });
      remove = () => map.remove();
    }

    draw();
    return () => {
      cancelled = true;
      remove();
    };
  }, [near, lat, lng, radius]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={label}
      className="relative z-0 h-[260px] w-full overflow-hidden rounded-panel bg-surface sm:h-[320px]"
    />
  );
}
