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
  return createOk(target.replace(/\/$/, "") || ".");
}

export function knownPaths(paths: string[]) {
  const known = new Set([".", ...paths]);
  for (const path of paths) for (let dir = posix.dirname(path); dir !== "."; dir = posix.dirname(dir)) known.add(dir);
  return known;
}

export function directoryFailure(dir: string, fix: string): Nullable<Failure> {
  if (statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return null;
  return { code: "dir-not-found", message: `${dir} is not a directory`, fix };
}

export const bundleFiles = (bundle: string) =>
  [...new Bun.Glob("**/*").scanSync({ cwd: bundle })].filter((file) => basename(file) !== "AGENTS.md").sort();

export const TAG = "Tag";
export const TAGS = "tags";
export const INDEX = "index.md";
export const LOG = "log.md";
export const TAG_INDEX = `${TAGS}/${INDEX}`;

export const tagsOf = (data: Nullable<Record<string, unknown>>) =>
  ((data?.tags as unknown[] | undefined) ?? []).map(String);

export const tagPath = (tag: string) => `${TAGS}/${tag}.md`;

export const isTagName = (tag: string) => tag !== "index" && tag !== "." && tag !== ".." && !tag.includes("/");

export function tagPaths(tags: Iterable<string>) {
  const paths = [...new Set(tags)].sort().map(tagPath);
  return paths.length > 0 ? [TAG_INDEX, ...paths] : [];
}

export const isIndex = (page: string) => basename(page) === INDEX;

export const isLog = (page: string) => basename(page) === LOG;

export const isConcept = (page: string) => !isIndex(page) && !isLog(page);

export const isPage = (file: string) => file.endsWith(".md") && !file.startsWith("raw/");

export const htmlPath = (page: string) =>
  isIndex(page) ? posix.join(posix.dirname(page), "index.html") : page.replace(/\.md$/, ".html");

export const outPath = (file: string) => (isPage(file) ? htmlPath(file) : file);

const RESERVED = [
  ["404.html", "klevar's 404 page"],
  ["_klevar/", "klevar's own assets"],
  [`${TAGS}/`, "klevar's tag pages"],
] as const;

export const reservedBy = (out: string) =>
  RESERVED.find(([path]) => out === path || (path.endsWith("/") && out.startsWith(path)))?.[1];
