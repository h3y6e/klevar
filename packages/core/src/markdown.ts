import { join } from "node:path";

import { type ComarkElement, type ComarkHeading, type ComarkNode, init, parseAST } from "md4x/standalone";
import type { Nullable } from "option-t/nullable";
import { createErr, createOk, isErr, type Result } from "option-t/plain_result";
import { tryCatchIntoResult } from "option-t/plain_result/try_catch";
import { PeleError, render } from "pele";
import temml from "temml";
import { type Node, parseDocument, visit } from "yaml";

import { isAgents, isIndex, isLog, isMarkdown } from "./bundle.ts";

export type { ComarkElement, ComarkHeading, ComarkNode };

export type Frontmatter = Record<string, unknown>;

type Parsed = {
  frontmatter: Result<Nullable<Frontmatter>, string>;
  nodes: ComarkNode[];
  headings: ComarkHeading[];
  elements: Map<string, ComarkElement[]>;
};

export const FONTS = {
  sans: "system-ui, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
};

const FRONTMATTER = /^---\r?\n((?:[\s\S]*?\r?\n)?)---(?:\r?\n|$)/;

await init();

export function parse(text: string): Parsed {
  const match = FRONTMATTER.exec(text);
  const unclosed = !match && /^---\r?(?:\n|$)/.test(text);
  const tree = parseAST(unclosed ? "" : text.slice(match?.[0].length ?? 0));
  return {
    frontmatter: unclosed ? createErr("frontmatter has no closing --- line") : match ? yaml(match[1]) : createOk(null),
    nodes: tree.nodes,
    headings: tree.meta.headings,
    elements: elementsByTag(tree.nodes),
  };
}

export async function readMarkdown(bundle: string, files: string[]) {
  const sources = files.filter(isMarkdown);
  const texts = await Promise.all(sources.map((source) => Bun.file(join(bundle, source)).text()));
  return sources.map((source, i) => ({ source, ...parse(texts[i]) }));
}

export function typeOf(data: Nullable<Frontmatter>) {
  const type = data?.type;
  return typeof type === "string" && type.trim() !== "" ? type : undefined;
}

export const isConcept = (source: string, data: Nullable<Frontmatter>) =>
  !isIndex(source) && !isLog(source) && typeOf(data) !== undefined;

export const isRendered = (source: string, data: Nullable<Frontmatter>) => isIndex(source) || isConcept(source, data);

export const publishedFiles = (files: string[], rendered: Set<string>) =>
  files.filter((file) => rendered.has(file) || !isAgents(file));

const LISTS = ["tags", "sources", "verified", "parameters"];

function yaml(source: string): Result<Frontmatter, string> {
  const document = parseDocument(source, { prettyErrors: false });
  const [error] = document.errors;
  if (error) {
    const lines = source.trimEnd().split("\n");
    const line = (lines[source.slice(0, error.pos[0]).split("\n").length - 1] ?? lines.at(-1)).trim();
    return createErr(`Cannot parse \`${line}\` in frontmatter as YAML: ${error.message}`);
  }
  let cyclic = false;
  visit(document, {
    Alias: (_, alias, path) => {
      cyclic ||= path.includes(alias.resolve(document) as Node);
    },
  });
  if (cyclic) return createErr("frontmatter has an alias inside the node it refers to");
  const parsed = tryCatchIntoResult(() => (document.toJS() as unknown) ?? {});
  if (isErr(parsed)) return createErr(`Cannot parse frontmatter as YAML: ${(parsed.err as Error).message}`);
  if (typeof parsed.val !== "object" || Array.isArray(parsed.val)) return createErr("frontmatter is not a mapping");
  const data = withoutBlanks(parsed.val) as Frontmatter;
  for (const key of LISTS) if (key in data && !Array.isArray(data[key])) data[key] = [data[key]];
  return createOk(data);
}

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);

function withoutBlanks(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutBlanks).filter((v) => !isBlank(v));
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .map(([k, v]) => [k, withoutBlanks(v)])
      .filter(([, v]) => !isBlank(v)),
  );
}

export function elementsByTag(nodes: ComarkNode[], found = new Map<string, ComarkElement[]>()) {
  for (const node of nodes) {
    if (typeof node === "string") continue;
    found.getOrInsertComputed(String(node[0]), () => []).push(node);
    elementsByTag(node.slice(2) as ComarkNode[], found);
  }
  return found;
}

function catching<E extends Error, T = string>(kind: abstract new (...args: never[]) => unknown, run: () => T) {
  const result = tryCatchIntoResult(run);
  if (isErr(result) && !(result.err instanceof kind)) throw result.err;
  return result as Result<T, E>;
}

export const math = (tex: string, display: boolean) =>
  catching<Error>(temml.ParseError, () => temml.renderToString(tex, { displayMode: display, throwOnError: true }));

export const mermaid = (code: string) =>
  catching<PeleError>(PeleError, () => render(code, { fontFamily: FONTS.sans, fontFamilyMono: FONTS.mono }).svg);

export const codeBlock = ([, { language }, code]: ComarkElement) => ({
  language: typeof language === "string" ? language : "",
  code: String((code as ComarkElement | undefined)?.[2] ?? ""),
});

export function normalizeLabel(label: string) {
  return label
    .replace(/[\t\n\r ]+/g, " ")
    .trim()
    .toLowerCase();
}

export const tagsOf = (data: Nullable<Frontmatter>) => [
  ...new Set(((data?.tags as unknown[] | undefined) ?? []).map(String)),
];

export type Source = {
  id?: unknown;
  title?: unknown;
  resource: string;
  author?: unknown;
  "x-klevar-accessed"?: unknown;
};

export const isMapping = (value: unknown): value is Frontmatter =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const entriesOf = (data: Nullable<Frontmatter>, key: "sources" | "verified" | "parameters") =>
  (data?.[key] as unknown[] | undefined) ?? [];

export const isSource = (entry: unknown): entry is Source => isMapping(entry) && typeof entry.resource === "string";

export const sourcesOf = (data: Nullable<Frontmatter>) => entriesOf(data, "sources").filter(isSource);

export const sameLabel = (a: unknown, b: unknown) => normalizeLabel(String(a)) === normalizeLabel(String(b));

export const sourceFor = <T extends { id?: unknown }>(sources: T[], label: string) =>
  sources.find((s) => s.id !== undefined && sameLabel(s.id, label));
