import { statSync } from "node:fs";
import { basename, posix } from "node:path";

import type { Nullable } from "option-t/nullable";
import { createErr, createOk, isErr, type Result } from "option-t/plain_result";
import { tryCatchIntoResult } from "option-t/plain_result/try_catch";

export type Failure = { code: string; message: string; fix: string };

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

export const hasScheme = (url: string) => SCHEME.test(url);
export const isHttp = (url: string) => /^https?:/i.test(url);
export const isOffPage = (url: string) => url.startsWith("#") || url.startsWith("//") || hasScheme(url);

export function splitUrl(url: string) {
  const suffix = url.search(/[?#]/);
  return suffix === -1 ? [url, ""] : [url.slice(0, suffix), url.slice(suffix)];
}

export function linkTarget(url: string, from: string): Result<Nullable<string>, string> {
  if (url === "" || isOffPage(url)) return createOk(null);
  const path = tryCatchIntoResult(() => decodeURIComponent(splitUrl(url)[0]));
  if (isErr(path)) return createErr(`Link target ${url} is not a correctly percent-encoded path`);
  const target = path.val.startsWith("/")
    ? posix.normalize(path.val.slice(1))
    : posix.join(posix.dirname(from), path.val);
  if (target === ".." || target.startsWith("../")) return createOk(null);
  return createOk(target.replace(/\/$/, "") || ".");
}

export const isOutside = (url: string, from: string) => {
  const target = linkTarget(url, from);
  return url !== "" && !isOffPage(url) && !isErr(target) && target.val === null;
};

export function knownPaths(paths: string[]) {
  const known = new Set([".", ...paths]);
  for (const path of paths) for (let dir = posix.dirname(path); dir !== "."; dir = posix.dirname(dir)) known.add(dir);
  return known;
}

export function directoryFailure(dir: string, fix: string): Nullable<Failure> {
  if (statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return null;
  return { code: "dir-not-found", message: `${dir} is not a directory`, fix };
}

export const bundleFiles = (bundle: string) => [...new Bun.Glob("**/*").scanSync({ cwd: bundle })].sort();

export const INDEX = "index.md";

export const isMarkdown = (file: string) => file.endsWith(".md");

export const isIndex = (file: string) => basename(file) === INDEX;

export const isLog = (file: string) => basename(file) === "log.md";

export const isAgents = (file: string) => basename(file) === "AGENTS.md";

export const isRaw = (file: string) => file.startsWith("raw/");

export const htmlPath = (page: string) =>
  isIndex(page) ? posix.join(posix.dirname(page), "index.html") : page.replace(/\.md$/, ".html");

export const ASSETS = "_klevar";

const RESERVED = [
  ["404.html", "klevar's 404 page"],
  [`${ASSETS}/`, "klevar's own files"],
] as const;

const reservedBy = (out: string) =>
  RESERVED.find(([path]) => out === path || (path.endsWith("/") && out.startsWith(path)))?.[1];

export function collisions(files: string[], rendered: Set<string>) {
  const owners = new Map<string, string>();
  return files.flatMap((file) => {
    const out = rendered.has(file) ? htmlPath(file) : file;
    const owner = reservedBy(out) ?? owners.get(out);
    owners.set(out, file);
    const written = out === file ? "" : ` is written to ${out}, which`;
    return owner ? [{ file, message: `${file}${written} conflicts with ${owner}` }] : [];
  });
}
