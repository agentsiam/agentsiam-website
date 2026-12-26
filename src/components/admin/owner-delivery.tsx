"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { proseDate } from "@/lib/admin/dates";
import { CONTACT_SLOT } from "@/lib/admin/owner-delivery-slot";
import { adminCandidatePath, adminPropertyPath } from "@/lib/admin/routes";
import type { S7StepKind } from "@/lib/admin/s7-steps";

/**
 * Asking pool owners about one guest lead, by hand.
 *
 * Every message is written on the server and only copied here. A person sends it from their
 * own LINE, Facebook or email, then presses the button that records it. Nothing on this
 * screen sends a message to anyone.
 *
 * The renter's details are the one thing gated: offered only once the owner has accepted the
 * terms and the renter ticked the box, and completed only by pasting the contact from the
 * request email, because the site does not hold it. Copy stays disabled until that is filled,
 * so a message with an empty contact line cannot be sent by accident.
 */

export type DeliveryRow = {
  propertyId: string;
  name: string;
  area: string;
  bedrooms: string;
  channel: string;
  /** The linked person and their details in one line, read live from that person. */
  handle: string;
  /** The person alone, such as "L-0003 Tanat". */
  ownerLabel: string;
  /** Where the details are edited: the person's Contact, owner lead or partner page. */
  handleHref?: string;
  status: string;
  fits: string[];
  misses: string[];
  termsAgreed: boolean;
  candidateId: string | null;
  askedOn: string;
  askedForEarlier: { leadId: string; askedOn: string }[];
  /** Null when the pool name is all notes in brackets, so there is no name to ask about. */
  ask: { th: string; en: string } | null;
  /** The introduction terms, for an owner who has not accepted them; null otherwise, or when
   * the price book could not be read. */
  terms: { th: string; en: string } | null;
  details: { th: string; en: string } | null;
  /** The house's OTA listings, opened with this lead's dates and guests filled in, for a
   * person to check by eye. Empty when the pool row has no listing link. */
  checkLinks?: { site: string; url: string }[];
  /** Whether the links carry the lead's dates, which they do only when both dates read. */
  checkLinksDated?: boolean;
};

type Language = "th" | "en";

const BUTTON =
  "rounded-full border border-hairline px-3 py-1.5 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY =
  "rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-3 py-1.5 text-xs font-semibold text-bg disabled:cursor-not-allowed disabled:opacity-50";

/** A message to copy. `label` names the box, which has no visible label of its own: the step
 * above it says what it is, but a screen reader reached the box with no name at all. */
function CopyBox({ text, label, disabled, children }: { text: string; label: string; disabled?: boolean; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2">
      <textarea
        readOnly
        aria-label={label}
        value={text}
        rows={Math.min(14, text.split("\n").length + 1)}
        className="w-full rounded-box border border-hairline bg-surface-2 p-3 font-mono text-xs text-text"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        className={PRIMARY}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copied" : "Copy message"}
      </button>
      {children}
      </div>
    </div>
  );
}

/** Which of the three messages an introduction is at, or 0 when it has ended. */
const AT_STEP: Record<S7StepKind, 0 | 1 | 2 | 3> = {
  "not on shortlist": 1,
  ask: 1,
  waiting: 1,
  rent: 1,
  terms: 2,
  ready: 3,
  "not available": 0,
  "ruled out": 0,
  booked: 0,
  "renter closed": 0,
};

/** One of the three messages: open when it is the one to send next, one line otherwise. */
function Step({ number, title, note, open, children }: { number: number; title: string; note?: string; open: boolean; children: ReactNode }) {
  return (
    <details open={open} className="border-t border-hairline py-2.5">
      <summary className="cursor-pointer text-xs font-semibold text-text">
        {number}. {title}
        {note ? <span className="font-normal text-muted"> {note}</span> : null}
      </summary>
      {children}
    </details>
  );
}

/** The three owner messages for one pool house on a guest lead's shortlist, in the order they are
 * sent. The house itself, its owner and where it stands are the card's, on the lead's page. */
export function OwnerDeliveryRow({
  leadId,
  row,
  consent,
  at,
}: {
  leadId: string;
  row: DeliveryRow;
  /** Where the introduction stands, which decides the message shown open. */
  at: S7StepKind;
  consent: "yes" | "no" | "not recorded";
}) {
  const router = useRouter();
  const [language, setLanguage] = useState<Language>("th");
  const languageName = language === "th" ? "Thai" : "English";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [contact, setContact] = useState("");

  async function act(action: "asked" | "terms") {
    if (
      action === "terms" &&
      !window.confirm(
        `Record that the owner of ${row.name} has accepted the introduction terms? This is what lets the renter's details be passed to them.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/owner-delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          leadId,
          propertyId: row.propertyId,
          candidateId: row.candidateId,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; warning?: string };
      if (!response.ok) {
        setError(body.error ?? "That did not save.");
      } else {
        // Saved, with something still to do by hand, such as a house with nobody linked to
        // carry its contact date.
        if (body.warning) setError(body.warning);
        router.refresh();
      }
    } catch {
      setError("That could not be sent. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const detailsAllowed = row.termsAgreed && consent === "yes" && row.candidateId !== null;
  const details = row.details ? row.details[language].replace(CONTACT_SLOT, contact.trim()) : "";

  const step = AT_STEP[at];
  const lines = [
    row.fits.length > 0 ? `Fits: ${row.fits.join("; ")}.` : "",
    row.misses.length > 0 ? `May not fit: ${row.misses.join("; ")}.` : "",
  ].filter(Boolean);

  return (
    <div className="mt-3 text-sm">
      {lines.length > 0 ? <p className="mb-2 text-xs text-muted">{lines.join(" ")}</p> : null}
      {row.askedForEarlier.length > 0 ? (
        <p className="mb-2 rounded-box bg-wash-gold p-2 text-xs text-deep-gold">
          Already asked for the same renter:{" "}
          {row.askedForEarlier.map((entry) => `${entry.leadId} on ${entry.askedOn}`).join(", ")}.
          Do not ask this owner again for this repeat.
        </p>
      ) : null}

      {row.handle ? <p className="mb-2 text-xs text-text wrap-anywhere">{row.handle}</p> : null}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Messages in</span>
        {(["th", "en"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={`${BUTTON} ${language === value ? "bg-surface-2" : ""}`}
            aria-pressed={language === value}
            onClick={() => setLanguage(value)}
          >
            {value === "th" ? "Thai" : "English"}
          </button>
        ))}
      </div>

      <Step number={1} title="Ask if it is free" note={row.askedOn ? `asked ${proseDate(row.askedOn)}` : undefined} open={step === 1}>
        <p className="mt-1 text-xs text-muted">The requirement only: no fee, no name, no contact, no budget.</p>
        {row.ask ? (
          <CopyBox text={row.ask[language]} label={`${row.propertyId}: ask if it is free, in ${languageName}`}>
            <button
              type="button"
              className={BUTTON}
              disabled={busy || row.candidateId === null}
              title={row.candidateId === null ? "Add it to the shortlist first" : undefined}
              onClick={() => act("asked")}
            >
              I sent it: record asked today
            </button>
          </CopyBox>
        ) : (
          <p className="mt-1 text-xs text-deep-red">
            No message: this house&apos;s name in the pool is all notes in brackets, which never reach an
            owner, so the message would name no house. Give the pool row the name its owner knows it by.
          </p>
        )}
        <p className="mt-3 text-xs text-muted">
          They answered? Dates go on{" "}
          <a href={`${adminPropertyPath(row.propertyId)}#availability`} className="font-semibold text-primary hover:underline">
            the house&apos;s availability
          </a>
          {row.candidateId === null ? null : (
            <>
              , the total rent on{" "}
              <a href={adminCandidatePath(leadId, row.candidateId)} className="font-semibold text-primary hover:underline">
                this offer
              </a>
            </>
          )}
          .
        </p>
      </Step>

      <Step number={2} title="Send the terms" note={row.termsAgreed ? "accepted" : "once the owner says it is free"} open={step === 2}>
        {row.termsAgreed ? (
          <p className="mt-1 text-xs text-deep-green">Terms already accepted: skip to step 3.</p>
        ) : row.terms ? (
          <CopyBox text={row.terms[language]} label={`${row.propertyId}: the terms, in ${languageName}`}>
            <button type="button" className={BUTTON} disabled={busy} onClick={() => act("terms")}>
              Owner accepted the terms
            </button>
          </CopyBox>
        ) : (
          <>
            <p className="mt-1 text-xs text-deep-red">
              No terms message: the fee could not be read from the price book.
            </p>
            <button type="button" className={`${BUTTON} mt-2`} disabled={busy} onClick={() => act("terms")}>
              Owner accepted the terms
            </button>
          </>
        )}
      </Step>

      <Step number={3} title="Pass on the renter&rsquo;s details" note="once the owner has accepted the terms" open={step === 3}>
        {detailsAllowed && row.details ? (
          <>
            <label className="mt-2 block text-xs text-muted">
              Paste how to reach the renter, from the request email for {leadId} in
              hi@agentsiam.com
              <input
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                className="mt-1 w-full rounded-box border border-hairline bg-bg p-2 text-sm text-text"
                maxLength={200}
              />
            </label>
            <CopyBox
              text={details}
              label={`${row.propertyId}: the renter's details, in ${languageName}`}
              disabled={contact.trim().length === 0}
            />
          </>
        ) : (
          <p className="mt-1 text-xs text-muted">
            {consent !== "yes"
              ? consent === "no"
                ? "Not offered: the renter did not tick the box allowing their request to be passed to an owner."
                : "Not offered: this lead was entered by hand, so there is no consent on record. Ask the renter first."
              : !row.termsAgreed
                ? "Not offered until the owner accepts the terms."
                : "Add it to the shortlist first."}
          </p>
        )}
      </Step>

      {error ? <p role="alert" className="mt-2 text-xs text-deep-red">{error}</p> : null}
    </div>
  );
}
