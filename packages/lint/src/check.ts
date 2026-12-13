import { dirname, join, relative } from "node:path";

import {
  bundleFiles,
  directoryFailure,
  type Failure,
  INDEX,
  isConcept,
  isIndex,
  isLog,
  isPage,
  isTagName,
  knownPaths,
  linkTarget,
  LOG,
  outPath,
  reservedBy,
  TAG,
  tagPaths,
  tagsOf,
} from "@klevar/core/bundle";
import { languageOf } from "@klevar/core/languages";
import {
  codeBlock,
  type ComarkElement,
  type ComarkNode,
  elementsByTag,
  math,
  mermaid,
  normalizeLabel,
  readPages,
  sourceFor,
  sourcesOf,
} from "@klevar/core/markdown";
import type { Nullable } from "option-t/nullable";
import { createErr, createOk, isErr, type Result } from "option-t/plain_result";

export const RULES = {
  "frontmatter-invalid": "error",
  "type-reserved": "error",
  "tag-invalid": "error",
  "reserved-file-invalid": "error",
  "path-reserved": "error",
  "footnote-undefined": "error",
  "footnote-source-unknown": "error",
  "footnote-resource-mismatch": "error",
  "source-resource-missing": "error",
  "link-target-missing": "error",
  "mermaid-invalid": "error",
  "math-invalid": "error",
  "component-unrendered": "error",
  "okf-version-missing": "warning",
  "field-missing": "warning",
  "type-unlike-directory": "warning",
  "not-a-concept": "warning",
  "source-unused": "warning",
  "path-field-unresolved": "warning",
  "source-not-permalink": "warning",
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
  data: Nullable<Record<string, unknown>>;
  nodes: ComarkNode[];
  elements: Map<string, ComarkElement[]>;
};
type Report = (page: { file: string }, rule: Rule, message: string) => void;

const NOT_A_CONCEPT = "No `type` in frontmatter, so this file is copied as is instead of becoming a page";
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

export async function check(bundle: string): Promise<Result<{ diagnostics: Diagnostic[]; files: number }, Failure>> {
  const missing = directoryFailure(bundle, "klevar lint <bundle-dir>");
  if (missing) return createErr(missing);
  const files = bundleFiles(bundle);
  const sources = files.filter(isPage);
  const diagnostics: Diagnostic[] = [];
  const report: Report = (page, rule, message) =>
    diagnostics.push({
      message,
      code: `klevar(${rule})`,
      severity: RULES[rule],
      filename: relative(process.cwd(), page.file),
    });

  for (const file of files) {
    const out = outPath(file);
    const owner = reservedBy(out);
    if (!owner) continue;
    const written = out === file ? "" : ` is written to ${out}, which`;
    report({ file: join(bundle, file) }, "path-reserved", `${file}${written} conflicts with ${owner}`);
  }

  const pages = (await readPages(bundle, sources)).map(({ source, frontmatter, nodes, elements }): Page => {
    const page = {
      file: join(bundle, source),
      source,
      data: isErr(frontmatter) ? null : frontmatter.val,
      nodes,
      elements,
    };
    if (isErr(frontmatter)) report(page, "frontmatter-invalid", frontmatter.err);
    else if (!isConcept(source)) checkReserved(page, report);
    else if (!page.data) report(page, "not-a-concept", NOT_A_CONCEPT);
    else checkFrontmatter(page, report);
    checkFootnotes(page, report);
    checkCode(page, report);
    checkComponents(page.nodes, page, report);
    return page;
  });
  const known = knownPaths([...files, ...tagPaths(pages.flatMap((page) => tagsOf(page.data)))]);
  for (const page of pages) {
    checkLinks(page, known, report);
    checkPathFields(page, known, report);
  }
  const concepts = pages.filter((page) => isConcept(page.source));
  checkFields(concepts, report);
  checkDirectoryTypes(concepts, report);
  checkVersion(bundle, pages, report);
  diagnostics.sort((a, b) => a.filename.localeCompare(b.filename));
  return createOk({ diagnostics, files: sources.length });
}

function checkFrontmatter(page: Page, report: Report) {
  const type = typeOf(page);
  if (!type) return report(page, "not-a-concept", NOT_A_CONCEPT);
  for (const tag of tagsOf(page.data).filter((t) => !isTagName(t))) {
    report(page, "tag-invalid", `Tag ${tag} cannot be a page name under tags/; avoid index, . and .. and /`);
  }
  if (type === TAG) report(page, "type-reserved", `type ${TAG} is reserved for klevar's tag pages`);
  for (const source of sourcesOf(page.data)) {
    if (typeof source.resource !== "string" || source.resource === "") {
      report(
        page,
        "source-resource-missing",
        `source ${source.id} has no resource; describe it in words if it has no URI`,
      );
    }
    const ref = typeof source.resource === "string" ? GITHUB_REF.exec(source.resource)?.[1] : undefined;
    if (ref && !SHA.test(ref)) {
      report(page, "source-not-permalink", `source ${source.id} points to ref ${ref} instead of a commit SHA`);
    }
  }
}

function checkReserved(page: Page, report: Report) {
  if (isIndex(page.source) && page.source !== INDEX && page.data) {
    report(page, "reserved-file-invalid", `${INDEX} below the bundle root takes no frontmatter`);
  }
  if (isLog(page.source) && page.data) report(page, "reserved-file-invalid", `${LOG} takes no frontmatter`);
}

function checkVersion(bundle: string, pages: Page[], report: Report) {
  const root = pages.find((page) => page.source === INDEX);
  if (typeof root?.data?.okf_version === "string") return;
  report({ file: join(bundle, INDEX) }, "okf-version-missing", `${INDEX} at the bundle root declares no okf_version`);
}

function checkFootnotes(page: Page, report: Report) {
  for (const text of verbatimFree(page.nodes)) {
    for (const [ref] of text.matchAll(FOOTNOTE)) {
      report(page, "footnote-undefined", `Footnote ${ref} has no definition`);
    }
  }
  if (!page.data) return;
  const sources = sourcesOf(page.data);
  for (const [, props, ...children] of all(page, "footnote")) {
    const label = String(props.label);
    const source = sourceFor(sources, label);
    if (!source) report(page, "footnote-source-unknown", `Footnote [^${label}] matches no sources[].id`);
    const resource = source?.resource;
    const links = (elementsByTag(children as ComarkNode[]).get("a") ?? []).map(([, { href }]) => String(href));
    if (typeof resource === "string" && links.length > 0 && !links.some((l) => sameUrl(l, resource))) {
      report(
        page,
        "footnote-resource-mismatch",
        `Footnote [^${label}] links to ${links[0]}, which does not match the source resource ${resource}`,
      );
    }
  }
  const referenced = new Set(all(page, "footnote-ref").map(([, { label }]) => normalizeLabel(String(label))));
  for (const source of sources) {
    if (typeof source.id === "string" && !referenced.has(normalizeLabel(source.id))) {
      report(page, "source-unused", `source ${source.id} is not cited by any footnote`);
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
  const data = page.data ?? {};
  const nested = (key: string) => (data[key] as { resource?: unknown } | undefined)?.resource;
  const fields: [string, unknown][] = [
    ["resource", data.resource],
    ["superseded_by", data.superseded_by],
    ["computation", data.computation],
    ["executor.resource", nested("executor")],
    ["attester.resource", nested("attester")],
    ...sourcesOf(data)
      .filter((s) => typeof s.resource === "string" && !/\s/.test(s.resource))
      .map((s): [string, unknown] => [`source ${s.id} resource`, s.resource]),
  ];
  for (const [field, value] of fields) {
    if (typeof value !== "string") continue;
    const target = linkTarget(value, page.source);
    if (isErr(target) || (target.val !== null && !target.val.startsWith("../") && !known.has(target.val))) {
      report(page, "path-field-unresolved", `${field} ${value} is neither a URL nor a file in the bundle`);
    }
  }
}

function sameUrl(a: string, b: string) {
  return (URL.parse(a)?.href ?? a) === (URL.parse(b)?.href ?? b);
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

function checkFields(pages: Page[], report: Report) {
  const typed = pages.filter((page) => typeOf(page));
  for (const [type, group] of Map.groupBy(typed, (page) => typeOf(page)!)) {
    for (const [key, count] of majorities(group, (page) => Object.keys(page.data!))) {
      for (const page of group) {
        if (key in page.data!) continue;
        report(page, "field-missing", `"${key}" is missing; ${count} of ${group.length} pages of type ${type} have it`);
      }
    }
  }
}

function checkDirectoryTypes(pages: Page[], report: Report) {
  const typed = pages.filter((page) => typeOf(page));
  for (const [dir, group] of Map.groupBy(typed, (page) => dirname(page.file))) {
    for (const [major, count] of majorities(group, (page) => [typeOf(page)!])) {
      for (const page of group) {
        const type = typeOf(page)!;
        if (type === major) continue;
        report(
          page,
          "type-unlike-directory",
          `type ${type} differs from ${major}, which ${count} of ${group.length} pages in ${relative(process.cwd(), dir) || "."} use`,
        );
      }
    }
  }
}

function majorities(group: Page[], values: (page: Page) => string[]): [string, number][] {
  if (group.length < MIN_GROUP) return [];
  const counts = new Map<string, number>();
  for (const page of group) for (const value of values(page)) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].filter(([, count]) => count / group.length >= MAJORITY);
}

function all(page: Page, tag: string) {
  return page.elements.get(tag) ?? [];
}

function typeOf(page: Page) {
  const type = page.data?.type;
  return typeof type === "string" && type !== "" ? type : undefined;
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
