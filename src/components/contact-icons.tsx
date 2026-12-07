import { LineGlyph } from "./line-cta";
import {
  CONTACT_EMAIL,
  LINE_ADD_FRIEND_URL,
  SAME_AS,
  WHATSAPP_CHAT_URL,
} from "@/lib/site";

/**
 * The footer's row of round contact icons: Facebook, LINE, WhatsApp and email.
 *
 * Filled brand marks, so they are not in icon.tsx, whose set is stroke-only by spec. The
 * same precedent as line-cta.tsx and logo.tsx: a mark lives beside the set. They are drawn
 * here as plain shapes rather than taken from each company's media kit; if that artwork is
 * ever dropped into public/, this is the file that changes.
 *
 * One colour for all four, white discs with the mark in ink, so the row reads as one
 * control and not as four logos competing with the page. Each link carries its own
 * accessible name; the SVGs are aria-hidden.
 */
export type ContactIconLabels = {
  facebook: string;
  line: string;
  whatsapp: string;
  email: string;
};

const FACEBOOK_URL = SAME_AS[0];

function FacebookGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4.5 w-4.5">
      <path d="M13.6 21.5v-8.2h2.75l.42-3.2H13.6V8.06c0-.93.26-1.56 1.6-1.56h1.7V3.63a22.6 22.6 0 0 0-2.48-.13c-2.46 0-4.14 1.5-4.14 4.25v2.36H7.5v3.2h2.78v8.19h3.32Z" />
    </svg>
  );
}

function WhatsAppGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4.5 w-4.5">
      <path
        fillRule="evenodd"
        d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Zm0 1.7a7.8 7.8 0 1 1-4 14.5l-.3-.2-2.8.8.8-2.7-.2-.3A7.8 7.8 0 0 1 12 4.2Z"
      />
      <path d="M9.1 7.6c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.9 4.5 4 2.2.9 2.7.7 3.1.7.5 0 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.8-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.5-1.5-1.8-.2-.3 0-.4.1-.5l.4-.5.3-.4c.1-.2 0-.3 0-.5l-.8-1.9Z" />
    </svg>
  );
}

function MailGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4.5 w-4.5"
    >
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <polyline points="4 7 12 13 20 7" />
    </svg>
  );
}

const disc =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-text transition-colors hover:bg-gold-on-ink";

export function ContactIcons({ labels }: { labels: ContactIconLabels }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={FACEBOOK_URL} target="_blank" rel="noreferrer" aria-label={labels.facebook} className={disc}>
        <FacebookGlyph />
      </a>
      <a href={LINE_ADD_FRIEND_URL} target="_blank" rel="noreferrer" aria-label={labels.line} className={disc}>
        <LineGlyph className="h-5 w-5" />
      </a>
      <a href={WHATSAPP_CHAT_URL} target="_blank" rel="noreferrer" aria-label={labels.whatsapp} className={disc}>
        <WhatsAppGlyph />
      </a>
      <a href={`mailto:${CONTACT_EMAIL}`} aria-label={labels.email} className={disc}>
        <MailGlyph />
      </a>
    </div>
  );
}
