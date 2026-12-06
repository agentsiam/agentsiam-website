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

/** Compile `files` (paths from the repo root) and return a require for the output plus a
 * cleanup. `name` labels the temporary folder. */
export function compile(name, files) {
  const cache = join(repo, "node_modules", ".cache");
  mkdirSync(cache, { recursive: true });
  const out = mkdtempSync(join(cache, `${name}-`));
  const config = join(out, "tsconfig.json");
  writeFileSync(
    config,
    JSON.stringify({
      compilerOptions: {
        outDir: join(out, "js"),
        rootDir: join(repo, "src"),
        module: "commonjs",
        moduleResolution: "node",
        target: "es2022",
        esModuleInterop: true,
        skipLibCheck: true,
        resolveJsonModule: true,
        jsx: "react-jsx",
        baseUrl: repo,
        paths: { "@/*": ["src/*"] },
        types: ["node"],
      },
      files: files.map((file) => join(repo, file)),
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
  Module._resolveFilename = function (request, ...rest) {
    if (request.startsWith("@/")) request = join(js, request.slice(2));
    return resolve.call(this, request, ...rest);
  };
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
