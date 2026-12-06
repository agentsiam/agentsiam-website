"use client";

import { useEffect, useState } from "react";
import type { DuplicateMatch } from "@/lib/admin/contact-keys";
import { adminContactPath, adminOwnerPath } from "@/lib/admin/routes";

/**
 * "This may already be L-0005", under a new owner lead's form while it is being filled in.
 *
 * Asked of the server half a second after the name or the contact stops changing, so a typed
 * phone number is compared there and no other owner's details come back. A hint, never a
 * block: the save goes ahead if the person adding the lead knows they are two owners. A match
 * opens in a new tab, so the form being filled in is not lost.
 */
export function DuplicateCheck({
  name,
  contact,
  line,
  email = "",
  lineId = "",
}: {
  name: string;
  contact: string;
  line: string;
  email?: string;
  lineId?: string;
}) {
  const [matches, setMatches] = useState<DuplicateMatch[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      if (![name, contact, line, email, lineId].some((value) => value.trim())) {
        setMatches([]);
        return;
      }
      try {
        const response = await fetch("/api/admin/duplicates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, contact, line, email, lineId }),
          signal: controller.signal,
        });
        if (!response.ok) {
          setMatches([]);
          return;
        }
        const body = (await response.json()) as { matches?: DuplicateMatch[] };
        setMatches(body.matches ?? []);
      } catch {
        // A check that cannot run says nothing. It is a hint, and the save does not wait on
        // it. What an earlier check found goes too: it was about what was typed before, and
        // left on screen it reads as a match for what is typed now.
        if (!controller.signal.aborted) setMatches([]);
      }
    }, 500);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [name, contact, line, email, lineId]);

  if (matches.length === 0) return null;
  return (
    <div role="status" className="w-full rounded-box bg-wash-gold px-3 py-2 text-xs text-deep-gold">
      <p className="font-semibold">This owner may already be in the file:</p>
      <ul className="mt-1 space-y-0.5">
        {matches.map((match) => (
          <li key={match.id}>
            <a
              href={match.id.startsWith("CT-") ? adminContactPath(match.id) : adminOwnerPath(match.id)}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline"
            >
              {match.id} {match.name}
            </a>{" "}
            ({match.stage || "no stage"}), {match.why}.
          </li>
        ))}
      </ul>
      <p className="mt-1">Open it to check. If it is the same owner, add to that lead&apos;s history instead.</p>
    </div>
  );
}
