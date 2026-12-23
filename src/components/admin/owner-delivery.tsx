"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CONTACT_SLOT } from "@/lib/admin/owner-delivery-slot";
import { adminCandidatePath, adminPropertyPath } from "@/lib/admin/routes";

/**
 * Asking pool owners about one renter lead, by hand.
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
  /** The four ranking steps, in order, when the row comes from the top-five ranking. They
   * replace `fits` and `misses` on screen, which only ever knew area and bedrooms. */
  steps?: StepChip[];
  /** Its place in the top five, counting from 1. */
  rank?: number;
  /** A thumbnail of its first saved photo, when it has one. */
  photo?: string | null;
  /** The house's OTA listings, opened with this lead's dates and guests filled in, for a
   * person to check by eye. Empty when the pool row has no listing link. */
  checkLinks?: { site: string; url: string }[];
  /** Whether the links carry the lead's dates, which they do only when both dates read. */
  checkLinksDated?: boolean;
  /** Set when the row fills a top-five place only because fewer than five passed. */
  nearMiss?: string;
};

export type StepChip = { label: string; grade: "fits" | "lower" | "out"; reason: string };

const GRADE_TONE: Record<StepChip["grade"], string> = {
  fits: "bg-wash-green text-deep-green",
  lower: "bg-wash-gold text-deep-gold",
  out: "bg-wash-red text-deep-red",
};

/** The four steps as one line of chips, shared with the site-house cards on the lead page. */
export function StepChips({ steps }: { steps: StepChip[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {steps.map((step) => (
        <li key={step.label} className={`rounded-box px-2 py-0.5 text-xs ${GRADE_TONE[step.grade]}`}>
          <span className="font-semibold">{step.label}:</span> {step.reason}
        </li>
      ))}
    </ul>
  );
}

type Language = "th" | "en";

const BUTTON =
  "rounded-full border border-hairline px-3 py-1.5 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY =
  "rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-3 py-1.5 text-xs font-semibold text-bg disabled:cursor-not-allowed disabled:opacity-50";

/** A message to copy. `label` names the box, which has no visible label of its own: the step
 * above it says what it is, but a screen reader reached the box with no name at all. */
function CopyBox({ text, label, disabled }: { text: string; label: string; disabled?: boolean }) {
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
      <button
        type="button"
        disabled={disabled}
        className={`${BUTTON} mt-1`}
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
    </div>
  );
}

/** One pool property with its asking tools. Exported so the lead page can list it among the
 * top five beside houses that are not in the pool. */
export function OwnerDeliveryRow({
  leadId,
  row,
  consent,
}: {
  leadId: string;
  row: DeliveryRow;
  consent: "yes" | "no" | "not recorded";
}) {
  const router = useRouter();
  const [language, setLanguage] = useState<Language>("th");
  const languageName = language === "th" ? "Thai" : "English";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [contact, setContact] = useState("");

  async function act(action: "add" | "asked" | "terms") {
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

  return (
    <li className="rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex items-start gap-4">
        {row.photo ? (
          // The photo goes where the property's name beside it goes. It is left out of the tab
          // order and of what a screen reader reads, which met it as a link with no name.
          <a href={adminPropertyPath(row.propertyId)} tabIndex={-1} aria-hidden="true" className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- a signed-in route, see PoolPhotos */}
            <img
              src={row.photo}
              alt=""
              loading="lazy"
              className="h-16 w-16 rounded-box object-cover"
            />
          </a>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-semibold">
              {row.rank ? <span className="text-text">{row.rank}. </span> : null}
              <a
                href={adminPropertyPath(row.propertyId)}
                className="text-primary hover:underline"
              >
                {row.propertyId} {row.name}
              </a>
            </span>
            <span
              className={`rounded-box px-2 py-0.5 text-xs font-semibold ${
                row.termsAgreed ? "bg-wash-green text-deep-green" : "bg-surface-2 text-muted"
              }`}
            >
              {row.termsAgreed ? "terms accepted" : "terms not accepted"}
            </span>
            {row.askedOn ? (
              <span className="text-xs font-semibold text-deep-green">asked {row.askedOn}</span>
            ) : null}
          </div>

          {/* The handle can be a whole link, with no space to break at: it breaks anywhere, so a
              phone does not get a page wider than its screen. */}
          <p className="mt-1 text-xs text-muted wrap-anywhere">
            {[row.area, row.bedrooms ? `${row.bedrooms} bed` : "", row.channel, row.handleHref ? "" : row.handle]
              .filter(Boolean)
              .join(", ") || (row.handleHref ? "" : "no details recorded")}
            {row.handleHref ? (
              <>
                {row.area || row.bedrooms || row.channel ? ", " : ""}
                <Link href={row.handleHref} className="text-primary hover:underline">
                  {row.handle}
                </Link>
              </>
            ) : null}
            {row.status ? `. Pool status: ${row.status}` : ""}
          </p>
        </div>
      </div>

      {row.nearMiss ? (
        <p className="mt-2 text-xs font-semibold text-deep-red">Near miss: {row.nearMiss}</p>
      ) : null}
      {row.steps ? (
        <StepChips steps={row.steps} />
      ) : (
        <p className="mt-2 text-xs">
          {row.fits.length > 0 ? (
            <span className="text-deep-green">Fits: {row.fits.join("; ")}. </span>
          ) : null}
          {row.misses.length > 0 ? (
            <span className="text-deep-red">May not fit: {row.misses.join("; ")}.</span>
          ) : null}
        </p>
      )}

      {row.askedForEarlier.length > 0 ? (
        <p className="mt-2 rounded-box bg-wash-gold p-2 text-xs text-deep-gold">
          Already asked for the same renter:{" "}
          {row.askedForEarlier.map((entry) => `${entry.leadId} on ${entry.askedOn}`).join(", ")}.
          Do not ask this owner again for this repeat.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {row.candidateId === null ? (
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => act("add")}>
            Add to shortlist
          </button>
        ) : (
          <a
            href={adminCandidatePath(leadId, row.candidateId)}
            className="text-xs text-primary hover:underline"
          >
            Edit this house for the lead
          </a>
        )}
        <span className="text-xs text-muted">Message in</span>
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

      <p className="mt-3 text-xs font-semibold text-muted">
        1. Ask if it is free. The requirement only: no fee, no name, no contact, no budget.
      </p>
      {row.ask ? (
        <CopyBox text={row.ask[language]} label={`${row.propertyId}: ask if it is free, in ${languageName}`} />
      ) : (
        <p className="mt-1 text-xs text-deep-red">
          No message: this house&apos;s name in the pool is all notes in brackets, which never reach an
          owner, so the message would name no house. Give the pool row the name its owner knows it by.
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={BUTTON}
          disabled={busy || row.candidateId === null}
          title={row.candidateId === null ? "Add it to the shortlist first" : undefined}
          onClick={() => act("asked")}
        >
          I sent it: record asked today
        </button>
      </div>

      <p className="mt-4 text-xs font-semibold text-muted">
        2. The terms, once the owner says it is free.
      </p>
      {row.termsAgreed ? (
        <p className="mt-1 text-xs text-deep-green">Terms already accepted: skip to step 3.</p>
      ) : (
        <>
          {row.terms ? (
            <CopyBox text={row.terms[language]} label={`${row.propertyId}: the terms, in ${languageName}`} />
          ) : (
            <p className="mt-1 text-xs text-deep-red">
              No terms message: the fee could not be read from the price book.
            </p>
          )}
          <div className="mt-2">
            <button type="button" className={BUTTON} disabled={busy} onClick={() => act("terms")}>
              Owner accepted the terms
            </button>
          </div>
        </>
      )}

      <p className="mt-4 text-xs font-semibold text-muted">
        3. The renter&rsquo;s details, once the owner has accepted the terms.
      </p>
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

      {error ? <p className="mt-2 text-xs text-deep-red">{error}</p> : null}
    </li>
  );
}
