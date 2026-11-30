import { join } from "node:path";

import { type ComarkElement, type ComarkHeading, type ComarkNode, init, parseAST } from "md4x/standalone";
import type { Nullable } from "option-t/nullable";
import { createErr, createOk, isErr, type Result } from "option-t/plain_result";
import { tryCatchIntoResult } from "option-t/plain_result/try_catch";
import { PeleError, render } from "pele";
import temml from "temml";

export type { ComarkElement, ComarkHeading, ComarkNode };

type Parsed = {
  frontmatter: Result<Nullable<Record<string, unknown>>, string>;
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
  const tree = parseAST(text.slice(match?.[0].length ?? 0));
  return {
    frontmatter: match ? yaml(match[1]) : createOk(null),
    nodes: tree.nodes,
    headings: tree.meta.headings,
    elements: elementsByTag(tree.nodes),
  };
}

export async function readPages(bundle: string, sources: string[]) {
  const texts = await Promise.all(sources.map((source) => Bun.file(join(bundle, source)).text()));
  return sources.map((source, i) => ({ source, ...parse(texts[i]) }));
}

const LISTS = ["tags", "sources", "verified", "parameters"];

function yaml(source: string): Result<Record<string, unknown>, string> {
  const duplicate = duplicateKey(source);
  if (duplicate) return createErr(`Key ${duplicate} appears twice in the same mapping of the frontmatter`);
  const parsed = tryCatchIntoResult(() => Bun.YAML.parse(source) ?? {});
  if (isErr(parsed)) {
    const lines = source.split("\n");
    const failing = lines.findIndex((_, i) =>
      isErr(tryCatchIntoResult(() => Bun.YAML.parse(lines.slice(0, i + 1).join("\n")))),
    );
    return createErr(
      `Cannot parse \`${lines[failing]?.trim()}\` in frontmatter as YAML: ${(parsed.err as Error).message}`,
    );
  }
  if (typeof parsed.val !== "object" || Array.isArray(parsed.val)) return createErr("frontmatter is not a mapping");
  const data = withoutBlanks(parsed.val) as Record<string, unknown>;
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

const KEY = /^( *)(- +)?(["']?)([^\s#"'{}[\]-][^:]*?)\3:(?: (.*)|$)/;
const BLOCK_SCALAR = /^[|>][-+0-9]*\s*(?:#.*)?$/;

function duplicateKey(source: string) {
  const mappings: { indent: number; keys: Set<string> }[] = [];
  let scalar: number | undefined;
  for (const line of source.split(/\r?\n/)) {
    if (scalar !== undefined && (line.trim() === "" || /^ */.exec(line)![0].length > scalar)) continue;
    scalar = undefined;
    const match = KEY.exec(line);
    if (!match) continue;
    const [, spaces, dash = "", , key, value = ""] = match;
    const indent = spaces.length + dash.length;
    if (BLOCK_SCALAR.test(value)) scalar = indent;
    while (mappings.length > 0 && mappings.at(-1)!.indent > indent) mappings.pop();
    if (dash && mappings.at(-1)?.indent === indent) mappings.pop();
    if (mappings.at(-1)?.indent !== indent) mappings.push({ indent, keys: new Set() });
    const { keys } = mappings.at(-1)!;
    if (keys.has(key)) return key;
    keys.add(key);
  }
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

export type Source = {
  id?: unknown;
  title?: unknown;
  resource?: unknown;
  "x-klevar-accessed"?: unknown;
  author?: unknown;
};

export const sourcesOf = (data: Nullable<Record<string, unknown>>): Source[] =>
  ((data?.sources as unknown[] | undefined) ?? []).filter((s): s is Source => typeof s === "object" && s !== null);

export const sourceFor = (sources: Source[], label: string) =>
  sources.find((s) => typeof s.id === "string" && normalizeLabel(s.id) === normalizeLabel(label));
