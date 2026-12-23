/**
 * Fills the design system's Email component.
 *
 * Every value is escaped here, in one place, so a caller passes plain words and can never pass
 * markup. A slot with no value throws rather than sending `{{slot}}` to somebody. The plain-text
 * version is built from the same words in the same call, so the two cannot say different things.
 *
 * What goes in each slot, per reader and per language, is `components/Email/README.md` in the
 * design system. The colours below are its colours: a mail app cannot read a token.
 */

import { HTML_LANG, type Locale } from "@/i18n/config";
import { CONTACT_EMAIL, POSTAL_ADDRESS, SITE_URL } from "@/lib/site";
import { EMAIL_TEMPLATE } from "./template";

/** Who the email is for, which decides the picture at its head. */
export type EmailReader = "renter" | "owner" | "team";

export type EmailBlock =
  | { type: "paragraph"; text: string }
  | { type: "details"; rows: { label: string; value: string }[] }
  | { type: "list"; title: string; items: { title: string; note: string; url: string }[] }
  | { type: "button"; label: string; url: string };

export type EmailContent = {
  reader: EmailReader;
  locale: Locale;
  subject: string;
  /** The plain start of the heading. English only; Thai and Chinese go whole into the marker. */
  headingStart?: string;
  /** The highlighted part of the heading. Three words at most in English. */
  headingMarked: string;
  /** What an inbox shows after the subject. */
  preheader: string;
  eyebrow?: string;
  blocks: EmailBlock[];
};

export type RenderedEmail = { subject: string; html: string; text: string };

/** The public folder holding the head pictures and the fonts. A sent email keeps loading them,
 * so a file here is never renamed or removed. */
const EMAIL_FOLDER = "/email";

const GROUND = "#f7f9fa";

const HERO: Record<EmailReader, { file: string; colour: string }> = {
  renter: { file: "email-hero-renter.jpg", colour: "#69a2c8" },
  owner: { file: "email-hero-owner.jpg", colour: "#51af7b" },
  team: { file: "email-hero-team.jpg", colour: "#fef76a" },
};

const LANGUAGE: Record<Locale, Record<string, string>> = {
  en: {
    font: "Poppins,'Helvetica Neue',Helvetica,Arial,sans-serif",
    line: "26px",
    h_size: "27px",
    h_size_wide: "36px",
    h_line: "38px",
    h_line_wide: "50px",
    h_track: "-0.02em",
    mark_pad: "0 5px",
    mark_wrap: "nowrap",
  },
  th: {
    font: "Thonburi,'Noto Sans Thai','Leelawadee UI',Tahoma,sans-serif",
    line: "28px",
    h_size: "25px",
    h_size_wide: "30px",
    h_line: "47px",
    h_line_wide: "54px",
    h_track: "0",
    mark_pad: "5px 6px 4px",
    mark_wrap: "normal",
  },
  zh: {
    font: "'PingFang SC','Microsoft YaHei','Noto Sans CJK SC',Arial,sans-serif",
    line: "26px",
    h_size: "27px",
    h_size_wide: "38px",
    h_line: "40px",
    h_line_wide: "52px",
    h_track: "0",
    mark_pad: "0 5px",
    mark_wrap: "normal",
  },
};

const [SHELL, BLOCKS] = split(EMAIL_TEMPLATE);

function split(template: string): [string, string] {
  const at = template.indexOf("<!-- BLOCKS.");
  if (at < 0) throw new Error("The email template has no BLOCKS comment.");
  return [template.slice(0, at), template.slice(at)];
}

function block(name: string, source: string): string {
  const open = `<!-- block:${name} -->`;
  const from = source.indexOf(open);
  const to = source.indexOf(`<!-- /block:${name} -->`);
  if (from < 0 || to < 0) throw new Error(`The email template has no block called ${name}.`);
  return source.slice(from + open.length, to);
}

function escape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** One pass, so a value that happens to contain `{{` is printed and never filled in turn. */
function fill(source: string, slots: Record<string, string>): string {
  return source.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    if (!Object.hasOwn(slots, name)) throw new Error(`The email slot ${name} has no value.`);
    return slots[name];
  });
}

/** Only a web address may be linked, so no value can turn into a script or another scheme. */
function link(url: string): string {
  if (!/^https?:\/\//.test(url)) throw new Error(`An email link has to be a full web address, not ${url}`);
  return escape(url);
}

function blockHtml(item: EmailBlock, language: Record<string, string>): string {
  const part = (name: string, slots: Record<string, string>) =>
    fill(block(name, BLOCKS), { ...language, ...slots });
  switch (item.type) {
    case "paragraph":
      return part("paragraph", { text: escape(item.text) });
    case "details":
      return part("details", {
        rows: item.rows
          .map((row) => part("row", { label: escape(row.label), value: escape(row.value) }))
          .join(""),
      });
    case "list":
      return part("list", {
        title: escape(item.title),
        items: item.items
          .map((entry) =>
            part("item", { title: escape(entry.title), note: escape(entry.note), url: link(entry.url) }),
          )
          .join(""),
      });
    case "button":
      return part("button", { label: escape(item.label), url: link(item.url) });
  }
}

function blockText(item: EmailBlock): string {
  switch (item.type) {
    case "paragraph":
      return item.text;
    case "details":
      return item.rows.map((row) => `${row.label}: ${row.value}`).join("\n");
    case "list":
      return [item.title, ...item.items.map((entry) => `- ${entry.title}\n  ${entry.note}\n  ${entry.url}`)].join("\n");
    case "button":
      return `${item.label}: ${item.url}`;
  }
}

/**
 * The email, as HTML and as plain text.
 *
 * `assets` is where the pictures and fonts load from: the live site for anything that is sent.
 * Only the admin's own preview passes something else, so a branch shows its own files.
 */
export function renderEmail(content: EmailContent, assets: string = SITE_URL): RenderedEmail {
  const language = LANGUAGE[content.locale];
  const hero = HERO[content.reader];

  const eyebrow = block("eyebrow", SHELL);
  const shell = SHELL.replace(
    `<!-- block:eyebrow -->${eyebrow}<!-- /block:eyebrow -->`,
    () => (content.eyebrow === undefined ? "" : eyebrow),
  );

  const html = fill(shell, {
    ...language,
    lang: HTML_LANG[content.locale],
    ground: GROUND,
    subject: escape(content.subject),
    preheader: escape(content.preheader),
    eyebrow: escape(content.eyebrow ?? ""),
    heading_start: escape(content.headingStart ?? ""),
    heading_marked: escape(content.headingMarked),
    hero_colour: hero.colour,
    hero_url: escape(`${assets}${EMAIL_FOLDER}/${hero.file}`),
    font_url: escape(`${assets}${EMAIL_FOLDER}`),
    site_url: link(SITE_URL),
    body: content.blocks.map((item) => blockHtml(item, language)).join("\n"),
  }).trimEnd();

  const text = [
    ...(content.eyebrow ? [content.eyebrow] : []),
    `${content.headingStart ?? ""}${content.headingMarked}`,
    ...content.blocks.map(blockText),
    [
      POSTAL_ADDRESS.legalName,
      `${POSTAL_ADDRESS.district}, ${POSTAL_ADDRESS.locality}, ${POSTAL_ADDRESS.country}`,
      CONTACT_EMAIL,
    ].join("\n"),
  ].join("\n\n");

  return { subject: content.subject, html, text };
}
