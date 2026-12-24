/**
 * Refuses a build whose functions have swollen.
 *
 * Vercel stores every function of every kept deployment and bills for the space. In December
 * 2026 the file tracer was copying this repo's .git and photo originals into every function,
 * 199 MB each, and it cost about $5 a day until somebody read the bill. Nothing on the site
 * looked wrong, so nothing said so.
 *
 * This reads the same trace files Vercel packages from and adds up what each function would
 * carry. It runs after every build, on previews as well as production, because a preview is
 * stored and billed too. The sizes are uncompressed and on disk, so they read higher than the
 * figure on a deployment's Resources tab.
 *
 * If it fires: look at the largest files it prints. The usual cause is a file path built from
 * process.cwd() without a turbopackIgnore comment. See CLAUDE.md, section 7. Raise the limit
 * only for a dependency the function really needs.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const LIMIT_MB = 50;
/** The one route that carries a Chrome, to print the property PDF. */
const LARGER = { "app/pdf/[token]/[file]/route.js.nft.json": 130 };
const limitOf = (name) => LARGER[name] ?? LIMIT_MB;
const ROOT = process.cwd();
const SERVER = join(ROOT, ".next/server");
const MB = 1024 * 1024;

if (!existsSync(SERVER)) {
  console.error("\n  check-function-size: no .next/server to read. Run it after next build.\n");
  process.exit(1);
}

const traces = readdirSync(SERVER, { recursive: true })
  .map(String)
  .filter((name) => name.endsWith(".nft.json"));

if (traces.length === 0) {
  console.error("\n  check-function-size: the build wrote no trace files, so nothing was checked.\n");
  process.exit(1);
}

const sizes = new Map();
function sizeOf(file) {
  if (!sizes.has(file)) {
    const stat = statSync(file, { throwIfNoEntry: false });
    sizes.set(file, stat?.isFile() ? stat.size : 0);
  }
  return sizes.get(file);
}

const functions = traces
  .map((name) => {
    const trace = join(SERVER, name);
    const { files } = JSON.parse(readFileSync(trace, "utf8"));
    const paths = [...new Set(files.map((file) => resolve(dirname(trace), file)))];
    return { name, paths, bytes: paths.reduce((sum, file) => sum + sizeOf(file), 0) };
  })
  .sort((a, b) => b.bytes - a.bytes);

const tooLarge = functions.filter((fn) => fn.bytes > limitOf(fn.name) * MB);
const largest = tooLarge[0] ?? functions[0];
const mb = (bytes) => `${(bytes / MB).toFixed(1)} MB`;

if (tooLarge.length > 0) {
  const over = tooLarge.length;
  const top = [...largest.paths].sort((a, b) => sizeOf(b) - sizeOf(a)).slice(0, 10);
  console.error(
    [
      "",
      "  Build refused: functions are too large, and Vercel bills for storing them.",
      "",
      `  ${over} of ${functions.length} are over their limit, ${limitOf(largest.name)} MB for this one. Largest: ${largest.name}, ${mb(largest.bytes)}.`,
      "  Its largest files:",
      ...top.map((file) => `    ${mb(sizeOf(file)).padStart(9)}  ${relative(ROOT, file)}`),
      "",
      "  See the .git trap in CLAUDE.md, section 7.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

console.log(`  Function size check: ${functions.length} traced, largest ${mb(largest.bytes)}, limit ${limitOf(largest.name)} MB.`);
