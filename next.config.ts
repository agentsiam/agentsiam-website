import type { NextConfig } from "next";
import path from "path";

/**
 * The admin, its sign-in page and its API are never shown inside another page. A page on any
 * agentsiam.com subdomain counts as the same site to the browser, so the cookie's SameSite rule
 * does not stop one from framing a signed-in admin and steering clicks on it. CSP's
 * frame-ancestors is the rule browsers follow now; X-Frame-Options says the same to older ones.
 * The admin frames nothing of its own, so the answer is none rather than same origin.
 */
const NEVER_FRAMED = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  images: {
    // AVIF ahead of WebP. Without this block `formats` defaults to WebP only, and the
    // optimizer was answering an AVIF-only Accept header with a JPEG. AVIF is 20 to 30%
    // smaller than WebP at the same quality on these photographs, and every browser that
    // matters has supported it for years; a browser that does not simply gets the WebP
    // that was being served before.
    formats: ["image/avif", "image/webp"],
  },
  // Pins the workspace root to this project, since a stray package-lock.json in
  // the parent home directory otherwise gets picked up by Turbopack's inference.
  turbopack: {
    root: path.join(__dirname),
  },
  // Keeps the photo originals (src/photos, about 166 MB in git) out of every Vercel Function.
  // The photo manifest imports every photo, and the tracer was copying the originals into all
  // 363 functions: 197 MB each, stored again for every retained deployment, which was most of
  // the Vercel bill in December 2026. Pages serve the photos as static assets, untouched by
  // this. Paired with the turbopackIgnore comments in og-hero.ts and the three stores; without
  // them a whole-project trace brings the photos back in. Check after a change: every function
  // under a deployment's Resources tab should stay near 30 MB.
  //
  // .git is excluded too. The CRM store's history reader looks for a git checkout beside the
  // document store, and the tracer answered by copying this repo's own .git (175 MB of pack
  // files) into every function. Measured with VERCEL_ANALYZE_BUILD_OUTPUT on 19/12/2026: each
  // function was 199 MB, of which .git/objects/pack was 175.65 MB.
  outputFileTracingExcludes: {
    "/**": ["./src/photos/**/*", "./.git/**/*"],
  },
  // The property PDF is printed by a Chrome that ships as files the tracer cannot see, and set in
  // the site's own fonts. Only that one route carries them.
  outputFileTracingIncludes: {
    "/pdf/*/*": [
      "./node_modules/@sparticuz/chromium/bin/**/*",
      "./src/fonts/{poppins-latin-600,poppins-latin-700,ibm-plex-sans-latin,ibm-plex-mono-latin,unbounded-latin}.woff2",
    ],
  },
  async headers() {
    return [
      { source: "/admin", headers: NEVER_FRAMED },
      { source: "/admin/:path*", headers: NEVER_FRAMED },
      { source: "/api/admin/:path*", headers: NEVER_FRAMED },
      {
        // The cleaning team's door codes, which are the one thing in that app worth
        // stealing. **This is the path they actually travel on since 17/11/2026**, when
        // the codes stopped being a page and became an answer the schedule asks for: the
        // page they appear on is saved by the service worker with no deadline, and a code
        // in that copy would still be there next week.
        //
        // It used to say /cleaning/codes, and for a few hours after that page was deleted
        // it was guarding a URL that 404s, which is the shape of a protection nobody
        // notices has stopped working. Two mechanisms keep a code off every disk between
        // the store and her eyes and neither depends on the other: this, and the same
        // header set by the route itself. The service worker keeping it only until the end
        // of the day is a third.
        source: "/api/cleaning/codes",
        headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
      },
      {
        // One photograph out of the private store, which since 18/11/2026 is the only way
        // to see one. A bank transfer screenshot and the inside of a guest's bedroom are
        // what travels here, so the same belt and braces as the door codes: the route sets
        // this header itself and this says it again, because the one that matters is
        // whichever of the two somebody has not accidentally deleted.
        source: "/api/cleaning/photo/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        // The pictures and fonts a sent email loads. A mail app fetches a font from another
        // origin, and drops it without this header.
        source: "/email/:path*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        // A service worker a browser holds for a day is a day of the app not updating.
        source: "/cleaning-sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // The design folds the company story into /how-it-works and drops /about. The old
      // page was a noindex stub, but the URL was linkable, so it keeps a permanent
      // redirect rather than turning into a 404. Same for the Thai and Chinese paths,
      // which never shipped but would otherwise 404 asymmetrically.
      { source: "/about", destination: "/how-it-works", permanent: true },
      { source: "/:locale(th|zh)/about", destination: "/:locale/how-it-works", permanent: true },

      // Riverside was renamed Wat Ket, the name of the old quarter on that bank of the Ping.
      // The old area URL was published, so it redirects rather than 404s.
      { source: "/destinations/riverside", destination: "/destinations/wat-ket", permanent: true },
      { source: "/:locale(th|zh)/destinations/riverside", destination: "/:locale/destinations/wat-ket", permanent: true },

      // Everything below is a URL the Wix site had indexed, taken from its own
      // pages-sitemap.xml on 15/08/2026 rather than from memory. That sitemap stops
      // existing when the Wix plan lapses on 04/09, so this list is the only record.
      //
      // Wix published 12 URLs. Five need nothing, because /, /contact, /lotushouse,
      // /privacy-policy and /terms-and-conditions keep their paths on the new site.
      // /about is handled above. The remaining six are below.
      //
      // The five service pages all land on /business-services, which is the single page
      // that replaced them. /services was the hub listing the other four, so it is the
      // closest match of the set, not a fallback.
      { source: "/services", destination: "/business-services", permanent: true },
      { source: "/business-consulting", destination: "/business-services", permanent: true },
      { source: "/oem", destination: "/business-services", permanent: true },
      { source: "/ecommerce", destination: "/business-services", permanent: true },
      { source: "/growth", destination: "/business-services", permanent: true },

      // The Google Maps pin and the Grab destination for Lotus House, as the guest messages
      // send them. A short link (maps.app.goo.gl, r.grab.com) in a message sent through
      // Trip.com was reported to stop the email rendering, so the message carries an
      // address on our own domain instead. Not permanent: a browser remembers a permanent
      // redirect for good, and a guest would keep an old pin.
      //
      // The map goes to the full Google address of the listing (its cid), not to the short
      // link. Grab publishes no long form of its link, and the short one is what opens the
      // app, so that one is passed on as it is.
      { source: "/lotushouse/map", destination: "https://www.google.com/maps?cid=7017306978236204226", permanent: false },
      { source: "/lotushouse/grab", destination: "https://r.grab.com/o/2iENJzam", permanent: false },

      // Uncorqt (a Barcelona wine bar AgentSiam consults for) keeps its stock app on Google
      // Apps Script. This is a short address for it. Not permanent: the Apps Script URL
      // changes if the app is ever redeployed as a new deployment.
      { source: "/uncorqtstock", destination: "https://script.google.com/macros/s/AKfycbyXfsk_GOYEYxW5_3Lg85HvrbU8VfYiZ8k7kkjG7qYdz-nIRa9unDJUks5SC1Gvqs-RWQ/exec", permanent: false },
    ];
  },
};

export default nextConfig;
