// The emails the site sends by itself (src/lib/email): the template is the design system's own,
// the approved words arrive whole, nothing typed can become markup, and a refused send says so.
// Resend and the store are stood in for, so nothing is sent. Run: npm run test:email
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { checker, compile, repo } from "./crm-test-compile.mjs";

process.env.RESEND_API_KEY = "test-key";
process.env.KV_REST_API_URL = "https://store.invalid";
process.env.KV_REST_API_TOKEN = "test-token";
delete process.env.NEXT_PUBLIC_SITE_URL;

const { load, done } = compile("email", ["src/lib/email/samples.ts", "src/lib/email/send.ts"], { images: true });
const { check, failures } = checker();

let resend = () => ({ status: 200, body: { id: "sent-1" } });
const sent = [];
const kept = [];
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  if (String(url).startsWith("https://store.invalid")) {
    if (body[0] === "LPUSH") kept.unshift(body[2]);
    return Response.json({ result: body[0] === "LRANGE" ? kept : 1 });
  }
  sent.push({ url: String(url), headers: init.headers, body });
  const answer = resend();
  return Response.json(answer.body, { status: answer.status });
};

try {
  const { EMAIL_TEMPLATE, EMAIL_TEMPLATE_SHA256 } = load("lib/email/template.js");
  const { renderEmail } = load("lib/email/render.js");
  const { acknowledgement } = load("lib/email/acknowledgement.js");
  const { sampleEmails } = load("lib/email/samples.js");
  const { sendAutomatic, readRefused } = load("lib/email/send.js");

  console.log("the template");
  check(
    "is the design system's, byte for byte",
    createHash("sha256").update(EMAIL_TEMPLATE, "utf8").digest("hex") === EMAIL_TEMPLATE_SHA256,
  );

  for (const locale of ["en", "th", "zh"]) {
    for (const content of sampleEmails(locale)) {
      const name = `${content.reader}, ${content.locale}`;
      const { subject, html, text } = renderEmail(content);
      console.log(name);
      check("has no unfilled slot and no template block", !/\{\{|BLOCKS|block:/.test(html));
      check("heading is the subject", `${content.headingStart ?? ""}${content.headingMarked}` === subject);
      const words = content.blocks.filter((b) => b.type === "paragraph").map((b) => b.text);
      check("every paragraph is in the HTML and the plain text", words.every((w) => html.includes(w.replace(/&/g, "&amp;")) && text.includes(w)));
      check("the inbox line is taken from the approved words", words.some((w) => w.includes(content.preheader)));
      const files = [...html.matchAll(/https:\/\/www\.agentsiam\.com\/email\/[\w.-]+/g)].map((m) => m[0]);
      check("loads one picture and three fonts, all of them in public/", files.length === 4 && files.every((f) => existsSync(join(repo, "public", new URL(f).pathname))));
      check("the footer names the company in the plain text too", text.includes("AgentSiam Co., Ltd.") && text.endsWith("hi@agentsiam.com"));
    }
  }

  console.log("what is typed");
  const hostile = renderEmail({
    ...acknowledgement("renter", "en"),
    eyebrow: "{{hero_url}} $& $1",
    blocks: [
      { type: "paragraph", text: `<script>alert("x")</script> {{subject}} $&` },
      { type: "details", rows: [{ label: "<b>", value: '"><img src=x>' }] },
    ],
  }).html;
  check("never becomes markup", !/<script>|<img src=x>|<b>/.test(hostile));
  check("is printed and never filled in as a slot", hostile.includes("{{subject}} $&amp;") && hostile.includes("{{hero_url}} $&amp; $1"));
  let threw = false;
  try {
    renderEmail({ ...acknowledgement("owner", "en"), blocks: [{ type: "button", label: "Go", url: "javascript:alert(1)" }] });
  } catch {
    threw = true;
  }
  check("cannot make a link that is not a web address", threw);

  console.log("sending");
  const email = renderEmail(acknowledgement("owner", "th"));
  const good = await sendAutomatic({ kind: "acknowledgement", to: "someone@example.com", email, idempotencyKey: "k1" });
  const call = sent.at(-1);
  check("goes to Resend and returns its id", good.ok && good.id === "sent-1" && call.url === "https://api.resend.com/emails");
  check("comes from hi@, and replies go there", call.body.from === "AgentSiam <hi@agentsiam.com>" && call.body.reply_to === "hi@agentsiam.com");
  check("carries both versions", call.body.html === email.html && call.body.text === email.text);
  check("is marked as automatic", call.body.headers["Auto-Submitted"] === "auto-replied" && call.body.headers["X-AgentSiam-Automatic"] === "acknowledgement");
  check("carries its key, so a retry sends once", call.headers["Idempotency-Key"] === "k1");
  check("records nothing when it went", kept.length === 0);

  resend = () => ({ status: 429, body: { message: "Daily limit reached for someone@example.com" } });
  const over = await sendAutomatic({ kind: "acknowledgement", to: "someone@example.com", email, idempotencyKey: "k2" });
  check("says why when Resend refuses", !over.ok && over.reason.includes("429") && over.reason.includes("Daily limit"));
  resend = () => { throw new Error("socket hang up"); };
  const down = await sendAutomatic({ kind: "morning-list", to: "someone@example.com", email, idempotencyKey: "k3" });
  check("says so when Resend cannot be reached", !down.ok && down.reason.includes("socket hang up"));
  const list = await readRefused();
  check("both are recorded, newest first", list.length === 2 && list[0].kind === "morning-list" && list[1].kind === "acknowledgement");
  check("without the address", !JSON.stringify(list).includes("someone@"));
} finally {
  done();
}
console.log(failures() === 0 ? "\nall ok" : `\n${failures()} failed`);
process.exit(failures() === 0 ? 0 : 1);
