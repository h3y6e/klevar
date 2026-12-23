import { dirname, join, relative } from "node:path";

import {
  bundleFiles,
  collisions,
  directoryFailure,
  type Failure,
  INDEX,
  isAgents,
  isIndex,
  isLog,
  isRaw,
  knownPaths,
  linkTarget,
} from "@klevar/core/bundle";
import { languageOf } from "@klevar/core/languages";
import {
  codeBlock,
  type ComarkElement,
  type ComarkNode,
  entriesOf,
  type Frontmatter,
  isConcept,
  isMapping,
  isRendered,
  isSource,
  math,
  mermaid,
  normalizeLabel,
  publishedFiles,
  readMarkdown,
  sameLabel,
  sourceFor,
  typeOf,
} from "@klevar/core/markdown";
import { isDeprecated, linkedFiles, pathFieldsOf, SYNONYMS, synonymsOf } from "@klevar/core/semantics";
import { isActor, isDate, parseTimestamp, STATUSES } from "@klevar/core/values";
import type { Nullable } from "option-t/nullable";
import { createErr, createOk, isErr, type Result } from "option-t/plain_result";

export const RULES = {
  "frontmatter-invalid": "error",
  "reserved-file-invalid": "error",
  "output-collision": "error",
  "mermaid-invalid": "error",
  "math-invalid": "error",
  "component-unrendered": "error",
  "okf-version-missing": "warning",
  "okf-version-unquoted": "warning",
  "not-a-concept": "warning",
  "type-unlike-directory": "warning",
  "status-unknown": "warning",
  "superseded-by-unused": "warning",
  "link-target-deprecated": "warning",
  stale: "warning",
  "synonyms-malformed": "warning",
  "name-duplicate": "warning",
  "timestamp-invalid": "warning",
  "actor-invalid": "warning",
  "required-key-missing": "warning",
  "source-resource-missing": "warning",
  "source-id-duplicate": "warning",
  "source-unused": "warning",
  "source-not-permalink": "warning",
  "footnote-undefined": "warning",
  "footnote-source-unknown": "warning",
  "link-target-missing": "warning",
  "path-field-unresolved": "warning",
  "code-language-unknown": "warning",
} as const;

type Rule = keyof typeof RULES;

export type Diagnostic = {
  message: string;
  code: `klevar(${Rule})`;
  severity: "error" | "warning";
  filename: string;
};

type Page = {
  file: string;
  source: string;
  data: Nullable<Frontmatter>;
  nodes: ComarkNode[];
  elements: Map<string, ComarkElement[]>;
};
type Report = (page: { file: string }, rule: Rule, message: string) => void;

const NOT_A_CONCEPT = "No `type` in frontmatter, so this file does not become a page";
const MAJORITY = 0.8;
const MIN_GROUP = 3;
const GITHUB_REF = /^https:\/\/github\.com\/[^/]+\/[^/]+\/(?:blob|tree)\/([^/]+)\//;
const SHA = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/i;
const FOOTNOTE = /\[\^([^\]\s]+)\]/g;
const VERBATIM = new Set(["code", "pre", "math", "math-display", "html"]);
const NATIVE = new Set([
  ...["p", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "ul", "ol", "li", "hr", "br", "pre", "code", "html"],
  ...["em", "strong", "del", "mark", "a", "img", "span", "table", "thead", "tbody", "tr", "th", "td"],
  ...["math", "math-display", "footnote-ref", "footnotes", "footnote", "alert"],
]);

export async function check(
  bundle: string,
  { now = Date.now() } = {},
): Promise<Result<{ diagnostics: Diagnostic[]; files: number }, Failure>> {
  const missing = directoryFailure(bundle, "klevar lint <bundle-dir>");
  if (missing) return createErr(missing);
  const files = bundleFiles(bundle);
  const diagnostics: Diagnostic[] = [];
  const report: Report = (page, rule, message) =>
    diagnostics.push({
      message,
      code: `klevar(${rule})`,
      severity: RULES[rule],
      filename: relative(process.cwd(), page.file),
    });

  const pages = (await readMarkdown(bundle, files)).map(({ source, frontmatter, nodes, elements }) => {
    const data = isErr(frontmatter) ? null : frontmatter.val;
    const page: Page = { file: join(bundle, source), source, data, nodes, elements };
    if (isErr(frontmatter)) report(page, "frontmatter-invalid", frontmatter.err);
    if (isIndex(source) || isLog(source)) checkReserved(page, report);
    else if (isConcept(source, data)) checkConcept(page, now, report);
    else if (!isErr(frontmatter) && !isRaw(source) && !isAgents(source)) report(page, "not-a-concept", NOT_A_CONCEPT);
    return page;
  });
  const rendered = pages.filter((page) => isRendered(page.source, page.data));
  const sources = new Set(rendered.map((page) => page.source));
  for (const { file, message } of collisions(publishedFiles(files, sources), sources)) {
    report({ file: join(bundle, file) }, "output-collision", message);
  }
  const known = knownPaths(files);
  for (const page of rendered) {
    checkFootnotes(page, report);
    checkCode(page, report);
    checkComponents(page.nodes, page, report);
    checkLinks(page, known, report);
  }
  const concepts = rendered.filter((page) => !isIndex(page.source));
  const deprecated = new Map(concepts.filter((page) => isDeprecated(page.data)).map((page) => [page.source, page]));
  for (const page of rendered) checkDeprecatedLinks(page, deprecated, report);
  checkNames(concepts, report);
  for (const page of concepts) {
    checkCitations(page, report);
    checkPathFields(page, known, report);
  }
  checkDirectoryTypes(concepts, report);
  checkVersion(bundle, pages, report);
  diagnostics.sort((a, b) => a.filename.localeCompare(b.filename));
  return createOk({ diagnostics, files: pages.length });
}

function checkConcept(page: Page, now: number, report: Report) {
  const data = page.data!;
  const { status, superseded_by, generated, stale_after, usage_window } = data;
  if (status !== undefined && !STATUSES.includes(status)) {
    report(page, "status-unknown", `status ${show(status)} is not draft, stable, or deprecated`);
  }
  if (superseded_by !== undefined && status !== "deprecated") {
    report(page, "superseded-by-unused", "superseded_by has a meaning only with status: deprecated");
  }
  const after = parseTimestamp(stale_after);
  if (after !== undefined && now >= after) {
    report(page, "stale", `stale_after ${show(stale_after)} has passed; check the page against its sources again`);
  }
  const synonyms = data[SYNONYMS];
  if (synonyms !== undefined && !(Array.isArray(synonyms) && synonyms.every((name) => typeof name === "string"))) {
    report(page, "synonyms-malformed", `${SYNONYMS} ${show(synonyms)} is not a list of strings`);
  }
  if (generated !== undefined) checkEntry(page, "generated", generated, ["by"], report);
  const verified = entriesOf(data, "verified");
  for (const [i, event] of verified.entries()) checkEntry(page, `verified[${i}]`, event, ["by", "at"], report);
  checkSources(page, report);

  const sources = entriesOf(data, "sources").filter(isMapping);
  const windows: [string, unknown][] = [
    ["usage_window", usage_window],
    ...sources.map((s): [string, unknown] => [`source ${s.id} usage_window`, s.usage_window]),
  ];
  for (const [field, window] of windows) {
    if (window !== undefined) checkEntry(page, field, window, ["from", "to"], report);
  }
  const timestamps: [string, unknown][] = [
    ["generated.at", isMapping(generated) ? generated.at : undefined],
    ...verified.map((v, i): [string, unknown] => [`verified[${i}].at`, isMapping(v) ? v.at : undefined]),
    ["stale_after", stale_after],
    ...sources.map((s): [string, unknown] => [`source ${s.id} last_modified`, s.last_modified]),
    ...windows.flatMap(([field, window]): [string, unknown][] =>
      isMapping(window)
        ? [
            [`${field}.from`, window.from],
            [`${field}.to`, window.to],
          ]
        : [],
    ),
  ];
  for (const [field, value] of timestamps) {
    if (value === undefined || parseTimestamp(value) !== undefined) continue;
    report(
      page,
      "timestamp-invalid",
      `${field} ${show(value)} is neither a date-time with an offset (2026-06-30T14:00:00Z) nor a date (2026-06-30)`,
    );
  }

  const actors: [string, unknown][] = [
    ["generated.by", isMapping(generated) ? generated.by : undefined],
    ...verified.map((v, i): [string, unknown] => [`verified[${i}].by`, isMapping(v) ? v.by : undefined]),
    ...sources.map((s): [string, unknown] => [`source ${s.id} author`, s.author]),
  ];
  for (const [field, value] of actors) {
    if (value === undefined || isActor(value)) continue;
    report(page, "actor-invalid", `${field} ${show(value)} is neither <producer>/<version> nor <scheme>:<id>`);
  }

  if (typeOf(data) !== "Attested Computation") return;
  checkEntry(page, "Attested Computation", data, ["runtime"], report);
  for (const [i, parameter] of entriesOf(data, "parameters").entries()) {
    checkEntry(page, `parameters[${i}]`, parameter, ["name", "type"], report);
  }
}

function checkDeprecatedLinks(page: Page, deprecated: Map<string, Page>, report: Report) {
  for (const target of linkedFiles(page)) {
    const superseded = deprecated.get(target)?.data?.superseded_by;
    if (!deprecated.has(target) || target === page.source) continue;
    const path = typeof superseded === "string" ? linkTarget(superseded, target) : undefined;
    const successor = path && !isErr(path) ? `, superseded by ${path.val ?? superseded}` : "";
    report(page, "link-target-deprecated", `Link target ${target} is deprecated${successor}`);
  }
}

const nameKey = (name: string) => normalizeLabel(name.normalize("NFKC"));

function checkNames(concepts: Page[], report: Report) {
  const claims = concepts
    .filter((page) => !isDeprecated(page.data))
    .flatMap((page) => {
      const names = [page.data?.title, ...synonymsOf(page.data)].filter((name) => typeof name === "string");
      return [...new Map(names.map((name) => [nameKey(name), name]))].map(([key, name]) => ({ key, name, page }));
    });
  for (const group of Map.groupBy(claims, ({ key }) => key).values()) {
    for (const { name, page } of group) {
      const others = group.filter((claim) => claim.page !== page).map((claim) => claim.page.source);
      if (others.length === 0) continue;
      report(page, "name-duplicate", `The name "${name}" is also a title or synonym of ${others.join(", ")}`);
    }
  }
}

const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

function checkEntry(page: Page, name: string, entry: unknown, required: string[], report: Report) {
  const missing = required.filter((key) => !isMapping(entry) || entry[key] === undefined);
  if (missing.length > 0) report(page, "required-key-missing", `${name} has no ${missing.join(" or ")}`);
}

function checkSources(page: Page, report: Report) {
  const ids = new Set<string>();
  for (const [i, source] of entriesOf(page.data, "sources").entries()) {
    const id = isMapping(source) ? source.id : undefined;
    const name = id === undefined ? `sources[${i}]` : `source ${id}`;
    if (id !== undefined) {
      const label = normalizeLabel(String(id));
      if (ids.has(label)) report(page, "source-id-duplicate", `${name} shares its id with another source`);
      ids.add(label);
    }
    if (!isSource(source)) {
      report(page, "source-resource-missing", `${name} has no resource; describe it in words if it has no URI`);
      continue;
    }
    const ref = GITHUB_REF.exec(source.resource)?.[1];
    if (ref && !SHA.test(ref)) {
      report(page, "source-not-permalink", `${name} points to ref ${ref} instead of a commit SHA`);
    }
  }
}

function checkReserved(page: Page, report: Report) {
  if (isIndex(page.source)) {
    if (page.source !== INDEX && page.data) {
      report(page, "reserved-file-invalid", `${INDEX} below the bundle root takes no frontmatter`);
    }
    return;
  }
  if (page.data) report(page, "reserved-file-invalid", "log.md takes no frontmatter");
  for (const node of page.nodes) {
    if (typeof node === "string" || node[0] !== "h2") continue;
    const [, , ...children] = node;
    const [date] = children;
    if (children.length === 1 && typeof date === "string" && isDate(date.trim())) continue;
    const heading = textOf(children);
    report(page, "reserved-file-invalid", `Date heading "${heading}" of log.md is not YYYY-MM-DD`);
  }
}

const textOf = (nodes: ComarkNode[]): string =>
  nodes.map((node) => (typeof node === "string" ? node : textOf(node.slice(2) as ComarkNode[]))).join("");

function checkVersion(bundle: string, pages: Page[], report: Report) {
  const root = pages.find((page) => page.source === INDEX);
  const version = root?.data?.okf_version;
  if (typeof version === "string") return;
  const file = { file: join(bundle, INDEX) };
  if (version === undefined) {
    report(file, "okf-version-missing", `${INDEX} at the bundle root declares no okf_version`);
  } else {
    report(file, "okf-version-unquoted", `okf_version ${show(version)} is not a string; quote it`);
  }
}

function checkFootnotes(page: Page, report: Report) {
  for (const text of verbatimFree(page.nodes)) {
    for (const [ref] of text.matchAll(FOOTNOTE)) {
      report(page, "footnote-undefined", `Footnote ${ref} has no definition`);
    }
  }
}

function checkCitations(page: Page, report: Report) {
  const sources = entriesOf(page.data, "sources").filter(isMapping);
  for (const [, { label }] of all(page, "footnote")) {
    if (!sourceFor(sources, String(label))) {
      report(page, "footnote-source-unknown", `Footnote [^${label}] matches no sources[].id`);
    }
  }
  const references = all(page, "footnote-ref");
  for (const { id } of sources) {
    if (id !== undefined && !references.some(([, { label }]) => sameLabel(label, id))) {
      report(page, "source-unused", `source ${id} is not cited by any footnote`);
    }
  }
}

function verbatimFree(nodes: ComarkNode[]): string[] {
  return nodes.flatMap((node) => {
    if (typeof node === "string") return [node];
    return VERBATIM.has(String(node[0])) ? [] : verbatimFree(node.slice(2) as ComarkNode[]);
  });
}

function checkLinks(page: Page, known: Set<string>, report: Report) {
  const urls = [
    ...all(page, "a").map(([, { href }]) => String(href)),
    ...all(page, "img").map(([, { src }]) => String(src)),
  ];
  for (const url of urls) {
    const target = linkTarget(url, page.source);
    if (isErr(target)) report(page, "link-target-missing", target.err);
    else if (target.val !== null && !target.val.endsWith(".md") && !known.has(target.val)) {
      report(page, "link-target-missing", `Link target ${url} does not exist`);
    }
  }
}

function checkPathFields(page: Page, known: Set<string>, report: Report) {
  for (const [field, path] of pathFieldsOf(page.data!)) {
    const target = linkTarget(path, page.source);
    if (isErr(target) || (target.val !== null && !known.has(target.val))) {
      report(page, "path-field-unresolved", `${field} ${path} is neither a URL nor a file in the bundle`);
    }
  }
}

function checkCode(page: Page, report: Report) {
  for (const [tag, , ...children] of [...all(page, "math"), ...all(page, "math-display")]) {
    const result = math(children.join(""), tag === "math-display");
    if (isErr(result)) report(page, "math-invalid", result.err.message);
  }
  for (const pre of all(page, "pre")) {
    const { language: lang, code } = codeBlock(pre);
    if (lang === "mermaid") {
      const result = mermaid(code);
      if (isErr(result)) report(page, "mermaid-invalid", result.err.message);
    } else if (lang !== "" && !languageOf(lang)) {
      report(page, "code-language-unknown", `Code language ${lang} cannot be highlighted`);
    }
  }
}

function checkDirectoryTypes(pages: Page[], report: Report) {
  for (const [dir, group] of Map.groupBy(pages, (page) => dirname(page.file))) {
    if (group.length < MIN_GROUP) continue;
    for (const [major, { length }] of Map.groupBy(group, (page) => typeOf(page.data)!)) {
      if (length / group.length < MAJORITY) continue;
      for (const page of group) {
        const type = typeOf(page.data)!;
        if (type === major) continue;
        report(
          page,
          "type-unlike-directory",
          `type ${type} differs from ${major}, which ${length} of ${group.length} pages in ${relative(process.cwd(), dir) || "."} use`,
        );
      }
    }
  }
}

function all(page: Page, tag: string) {
  return page.elements.get(tag) ?? [];
}

function checkComponents(nodes: ComarkNode[], page: Page, report: Report, slots = false) {
  for (const node of nodes) {
    if (typeof node === "string") continue;
    const [tag, , ...children] = node;
    const native = tag === null || NATIVE.has(tag) || (slots && tag === "template");
    if (!native)
      report(
        page,
        "component-unrendered",
        `:${tag} is an MDC component, which klevar does not render; wrap it in backticks to show it as text`,
      );
    checkComponents(children, page, report, !native);
  }
}
