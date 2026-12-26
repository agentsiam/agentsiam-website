/*
 * Compiles the CRM admin modules to CommonJS in a temporary folder and loads them, for the
 * CRM tests beside this file. records.ts and store.ts import through the `@/` path, which
 * plain node cannot resolve, so the compile maps it and a require hook follows the map.
 * Nothing leaves this process; the folder is removed when the caller calls `done`.
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
export const repo = join(here, "..");

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".avif"];

/** Compile `files` (paths from the repo root) and return a require for the output plus a
 * cleanup. `name` labels the temporary folder. With `images`, a module that imports a
 * photograph (the photo manifest, and so property.ts and search.ts) compiles and loads:
 * each image is typed as Next's StaticImageData and loads as `{ src: <path> }`. With `strict`, it
 * compiles as the site does, which a module that narrows an `ok: true | false` answer needs. */
export function compile(name, files, { images = false, strict = false } = {}) {
  const cache = join(repo, "node_modules", ".cache");
  mkdirSync(cache, { recursive: true });
  const out = mkdtempSync(join(cache, `${name}-`));
  const config = join(out, "tsconfig.json");
  const extra = [];
  if (images) {
    const declarations = join(out, "images.d.ts");
    writeFileSync(
      declarations,
      IMAGE_EXTENSIONS.map(
        (ext) =>
          `declare module "*${ext}" { const image: import("next/image").StaticImageData; export default image; }`,
      ).join("\n"),
    );
    extra.push(declarations);
  }
  writeFileSync(
    config,
    JSON.stringify({
      compilerOptions: {
        outDir: join(out, "js"),
        rootDir: join(repo, "src"),
        module: "commonjs",
        moduleResolution: "node",
        target: "es2022",
        strict,
        esModuleInterop: true,
        skipLibCheck: true,
        resolveJsonModule: true,
        jsx: "react-jsx",
        baseUrl: repo,
        paths: { "@/*": ["src/*"] },
        types: ["node"],
      },
      files: [...files.map((file) => join(repo, file)), ...extra],
    }),
  );
  try {
    execFileSync("npx", ["tsc", "-p", config], { cwd: repo, stdio: "inherit" });
  } catch {
    rmSync(out, { recursive: true, force: true });
    console.error("the modules did not compile, so nothing was run");
    process.exit(1);
  }
  const js = join(out, "js");
  const resolve = Module._resolveFilename;
  const isImage = (request) => IMAGE_EXTENSIONS.some((ext) => request.toLowerCase().endsWith(ext));
  Module._resolveFilename = function (request, ...rest) {
    // Photographs stay in src/, which tsc does not copy, so they resolve there.
    if (images && request.startsWith("@/") && isImage(request)) {
      return join(repo, "src", request.slice(2));
    }
    if (request.startsWith("@/")) request = join(js, request.slice(2));
    return resolve.call(this, request, ...rest);
  };
  if (images) {
    for (const ext of IMAGE_EXTENSIONS) {
      Module._extensions[ext] = (module, filename) => {
        module.exports = { __esModule: true, default: { src: filename } };
      };
    }
  }
  const require = createRequire(join(js, "index.js"));
  return {
    load: (path) => require(join(js, path)),
    done: () => rmSync(out, { recursive: true, force: true }),
  };
}

/** A check that prints ok or FAIL and counts failures. */
export function checker() {
  let failures = 0;
  const check = (name, ok, detail = "") => {
    if (!ok) failures += 1;
    console.log((ok ? "  ok    " : "  FAIL  ") + name + (!ok && detail ? `\n        ${detail}` : ""));
  };
  return { check, failures: () => failures };
}
