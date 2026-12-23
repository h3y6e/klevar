import { rm } from "node:fs/promises";
import { basename, join, posix, resolve } from "node:path";

import {
  ASSETS,
  bundleFiles,
  collisions,
  type Failure,
  hasScheme,
  htmlPath,
  INDEX,
  isHttp,
  isIndex,
  isOffPage,
  isOutside,
  knownPaths,
  linkTarget,
  splitUrl,
} from "@klevar/core/bundle";
import { languageOf } from "@klevar/core/languages";
import {
  codeBlock,
  type ComarkElement,
  type ComarkHeading,
  type ComarkNode,
  elementsByTag,
  FONTS,
  type Frontmatter,
  isMapping,
  isRendered,
  math,
  mermaid as renderMermaid,
  publishedFiles,
  readMarkdown,
  type Source,
  sourceFor,
  sourcesOf,
  tagsOf,
  typeOf,
} from "@klevar/core/markdown";
import { currentVerification, isDeprecated, linkedFiles, synonymsOf } from "@klevar/core/semantics";
import chatIcon from "@phosphor-icons/core/assets/bold/chat-centered-text-bold.svg" with { type: "text" };
import infoIcon from "@phosphor-icons/core/assets/bold/info-bold.svg" with { type: "text" };
import lightbulbIcon from "@phosphor-icons/core/assets/bold/lightbulb-bold.svg" with { type: "text" };
import warningIcon from "@phosphor-icons/core/assets/bold/warning-bold.svg" with { type: "text" };
import octagonIcon from "@phosphor-icons/core/assets/bold/warning-octagon-bold.svg" with { type: "text" };
import sidebarIcon from "@phosphor-icons/core/assets/regular/sidebar-simple.svg" with { type: "text" };
import { createErr, createOk, isErr, type Result } from "option-t/plain_result";
import peleScript from "pele/global" with { type: "text" };
import {
  type BundledLanguage,
  type CodeOptionsMultipleThemes,
  createHighlighter,
  type Highlighter,
  type ShikiTransformer,
} from "shiki";
import { createOnigurumaEngine } from "shiki/engine/oniguruma";
import temmlFont from "temml/dist/Temml.woff2" with { type: "bytes" };

import style from "./site.css" with { type: "text" };
import kiso from "kiso.css" with { type: "text" };
import temmlStyle from "temml/dist/Temml-Local.css" with { type: "text" };

export type Site = Map<string, string | Uint8Array<ArrayBuffer>>;

type Page = {
  source: string;
  title: string;
  data: Frontmatter;
  nodes: ComarkNode[];
  headings: ComarkHeading[];
  concept: boolean;
  links: Set<string>;
  index?: string;
};
type Context = {
  page: Page;
  concepts: Map<string, Page>;
  existing: Set<string>;
  sources: Set<string>;
  paths: Map<string, string>;
};

export const MARKER = ".klevar";

const VOID = new Set(["br", "hr", "img", "input"]);

const MOUNT = `for (const f of document.querySelectorAll("figure.mermaid")) pele.mount(f, f.dataset.source);`;
const TAG_INDEX = `${ASSETS}/tags.md`;
const encodePath = (path: string) => encodeURI(path).replace(/[?#:]/g, encodeURIComponent);

function tagPaths(pages: Page[]) {
  const names = new Map<string, number>();
  return new Map(
    [...new Set(pages.flatMap((p) => tagsOf(p.data)))].sort().map((tag) => {
      const name = tag.replace(/~/g, "~0").replace(/\//g, "~1").replace(/\\/g, "~2");
      const folded = name.normalize("NFC").toLowerCase();
      const count = (names.get(folded) ?? 0) + 1;
      names.set(folded, count);
      return [tag, `${ASSETS}/tags/${name}${count === 1 ? "" : `~~${count}`}.md`];
    }),
  );
}

const tagLink = (tag: string, paths: Map<string, string>, ...children: ComarkNode[]): ComarkNode => [
  "a",
  { class: "tag", href: `/${encodePath(paths.get(tag)!)}` },
  tag,
  ...children,
];

const RELOAD = `new EventSource("/_klevar/events").onmessage = () => location.reload();`;

export async function renderSite(bundle: string, { live = false } = {}): Promise<Result<Site, Failure>> {
  const found = bundleFiles(bundle);
  const pages: Page[] = [];
  const languages = new Set<BundledLanguage>();
  for (const parsed of await readMarkdown(bundle, found)) {
    const { source } = parsed;
    if (isErr(parsed.frontmatter)) {
      return createErr({
        code: "frontmatter-invalid",
        message: `${join(bundle, source)}: ${parsed.frontmatter.err}`,
        fix: `klevar lint ${bundle}`,
      });
    }
    if (!isRendered(source, parsed.frontmatter.val)) continue;
    const { title, description } = parsed.frontmatter.val ?? {};
    const data = isIndex(source) ? { title, description } : parsed.frontmatter.val!;
    const fallback = isIndex(source)
      ? basename(posix.dirname(source) === "." ? resolve(bundle) : posix.dirname(source))
      : basename(source, ".md");
    const heading = parsed.headings.find((h) => h.level === 1)?.text ?? fallback;
    pages.push({
      source,
      title: typeof title === "string" ? title : heading,
      data,
      nodes: parsed.nodes,
      headings: parsed.headings,
      concept: !isIndex(source),
      links: linkedFiles({ ...parsed, data }),
    });
    for (const pre of parsed.elements.get("pre") ?? []) {
      const id = languageOf(codeBlock(pre).language);
      if (id) languages.add(id);
    }
  }

  const sources = new Set(pages.map((p) => p.source));
  const files = publishedFiles(found, sources);
  const [collision] = collisions(files, sources);
  if (collision) {
    return createErr({
      code: "output-collision",
      message: `${join(bundle, collision.file)}: ${collision.message}`,
      fix: `Rename ${join(bundle, collision.file)}`,
    });
  }

  await loadLanguages(languages);
  const paths = tagPaths(pages);
  const tags = tagPages(pages, paths);
  for (const tag of tags) sources.add(tag.source);
  const existing = knownPaths([...files, ...tags.map((t) => t.source)]);
  const assets = files.filter((file) => !sources.has(file));
  const bytes = await Promise.all(assets.map((file) => Bun.file(join(bundle, file)).bytes()));
  const site: Site = new Map(assets.map((file, i) => [file, bytes[i]]));
  const tagIndex = tags.find((t) => t.source === TAG_INDEX);
  const home = pages.find((p) => p.source === INDEX);
  const layout = { nav: navigation(pages, tagIndex), home, live };
  const concepts = new Map(pages.filter((p) => p.concept).map((p) => [p.source, p]));
  for (const page of [...pages, ...tags]) {
    site.set(htmlPath(page.source), html({ page, concepts, existing, sources, paths }, layout));
  }
  site.set("404.html", notFound(home));
  site.set(`${ASSETS}/pele.js`, peleScript);
  site.set(`${ASSETS}/mount.js`, MOUNT);
  site.set(
    `${ASSETS}/style.css`,
    `${kiso}\n${temmlStyle}\n:root { --sans: ${FONTS.sans}; --mono: ${FONTS.mono}; }\n${style}`,
  );
  site.set(`${ASSETS}/Temml.woff2`, temmlFont);
  return createOk(site);
}

export async function writeSite(out: string, site: Site) {
  await rm(out, { recursive: true, force: true });
  await Bun.write(join(out, MARKER), "");
  await Promise.all(site.entries().map(([path, content]) => Bun.write(join(out, path), content)));
}

const decorative = (svg: string) => svg.replace("<svg ", '<svg aria-hidden="true" ');
const SIDEBAR_ICON = decorative(sidebarIcon);

type Layout = { nav: (page: Page, sections: string) => string; home: Page | undefined; live: boolean };

function html(context: Context, { nav, home, live }: Layout) {
  const { page } = context;
  const root = up(posix.dirname(htmlPath(page.source)));
  const { description } = page.data;
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${Bun.escapeHTML(home && home !== page ? `${page.title} | ${home.title}` : page.title)}</title>
${typeof description === "string" ? `<meta name="description" content="${Bun.escapeHTML(description)}">\n` : ""}<link rel="stylesheet" href="${root}${ASSETS}/style.css">
</head>
<body>
<input type="checkbox" id="collapse" class="collapse" aria-label="サイドバーを畳む">
<label class="icon expand" for="collapse">${SIDEBAR_ICON}</label><button class="icon menu" popovertarget="nav" aria-label="メニュー">${SIDEBAR_ICON}</button>
<div class="page">
<main>
${toHtml(body(context), context, "\n")}
</main>
${aside(context)}</div>
<nav id="nav" popover aria-label="ページ"><button class="icon close" popovertarget="nav" popovertargetaction="hide" aria-label="閉じる">${SIDEBAR_ICON}</button><label class="icon fold" for="collapse">${SIDEBAR_ICON}</label>${nav(page, toHtml(toc(page.headings, { class: "sections" }), context))}</nav>
<script src="${root}${ASSETS}/pele.js"></script>
<script src="${root}${ASSETS}/mount.js"></script>${live ? `\n<script>${RELOAD}</script>` : ""}
</body>
</html>
`;
}

function body(context: Context): ComarkNode[] {
  const { page, existing, paths } = context;
  const { resource, description } = page.data;
  const type = typeOf(page.data);
  const index = page.index ?? posix.join(posix.dirname(page.source), INDEX);
  const pills: ComarkNode[] = [
    ...(type !== undefined
      ? [
          (existing.has(index)
            ? ["a", { class: "type", href: `/${encodePath(index)}` }, type]
            : ["span", { class: "type" }, type]) as ComarkNode,
        ]
      : []),
    ...(page.concept ? statusPill(page) : []),
  ];
  const meta = [
    ...tagsOf(page.data).map((tag) => tagLink(tag, paths)),
    ...(typeof resource === "string"
      ? [["span", { class: "resource" }, ["a", { href: resource }, resource.replace(/^https?:\/\//, "")]]]
      : []),
  ] as ComarkNode[];
  const nodes = page.nodes.filter((n) => !isElement(n, "footnotes"));
  const h1 = nodes.findIndex((n) => isElement(n, "h1"));
  const head: ComarkNode[] = [
    ...(pills.length > 0 ? [["p", { class: "labels" }, ...pills] as ComarkNode] : []),
    ...(h1 >= 0 ? [nodes[h1]] : []),
    ...(typeof description === "string" ? [["p", { class: "lead" }, description] as ComarkNode] : []),
    ...(page.concept ? [...supersededBy(context), ...synonyms(page)] : []),
    ...(meta.length > 0 ? [["p", { class: "labels meta" }, ...meta] as ComarkNode] : []),
  ];
  return [
    ["header", { class: "head" }, ...head],
    ...nodes.filter((_, i) => i !== h1),
    ...footnotes(context),
    ...backlinks(context),
    ...(page.concept ? closing(page) : []),
  ];
}

const time = (at: string): ComarkNode => [
  "time",
  { datetime: at },
  at.replace("T", " ").replace(/:\d\d(?:\.\d+)?Z$/, " UTC"),
];

function closing({ data }: Page): ComarkNode[] {
  const { generated, stale_after: after } = data;
  const verification = currentVerification(data);
  const line = (...children: ComarkNode[]): ComarkNode => ["p", { class: "closing" }, ...children];
  return [
    ...(isMapping(generated) && generated.by !== undefined ? [line("Generated by ", ...event(generated))] : []),
    ...(verification ? [line("Verified by ", ...event(verification))] : []),
    ...(after === undefined ? [] : [line("Stale after ", time(show(after)))]),
  ];
}

const event = ({ by, at }: { by?: unknown; at?: unknown }): ComarkNode[] => [
  String(by),
  ...(typeof at === "string" ? [" · ", time(at)] : []),
];

const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

function synonyms({ data }: Page): ComarkNode[] {
  const names = synonymsOf(data);
  return names.length > 0 ? [["p", { class: "synonyms" }, `Synonyms: ${names.join(", ")}`]] : [];
}

function statusPill({ data: { status } }: Page): ComarkNode[] {
  if (status === undefined || status === "stable") return [];
  return [["span", { class: status === "draft" ? "status" : "status alarm" }, show(status)]];
}

function supersededBy({ page, concepts, existing }: Context): ComarkNode[] {
  const { superseded_by: path } = page.data;
  if (!isDeprecated(page.data) || typeof path !== "string") return [];
  const target = linkTarget(path, page.source);
  const title = isErr(target) || target.val === null ? undefined : concepts.get(target.val)?.title;
  const successor: ComarkNode = followable(path, page.source, existing) ? ["a", { href: path }, title ?? path] : path;
  return [["p", {}, "Superseded by ", successor]];
}

function backlinks({ page, concepts }: Context): ComarkNode[] {
  if (!page.concept) return [];
  const linking = [...concepts.values()]
    .filter((p) => p !== page && p.links.has(page.source))
    .sort((a, b) => a.title.localeCompare(b.title));
  if (linking.length === 0) return [];
  const items = linking.map((p): ComarkNode => {
    const retired: ComarkNode[] = isDeprecated(p.data) ? [" (deprecated)"] : [];
    return ["li", {}, ["a", { href: `/${encodePath(p.source)}` }, p.title], ...retired];
  });
  return [["section", { class: "backlinks" }, ["ul", {}, ...items]]];
}

function tagPages(pages: Page[], paths: Map<string, string>): Page[] {
  const byTag = new Map<string, Page[]>();
  for (const p of pages) for (const tag of tagsOf(p.data)) byTag.getOrInsertComputed(tag, () => []).push(p);
  const tags = [...paths.keys()];
  if (tags.length === 0) return [];
  const page = (source: string, data: Frontmatter & { title: string }, nodes: ComarkNode[]): Page => ({
    source,
    title: data.title,
    data,
    nodes: [["h1", {}, data.title], ...nodes],
    headings: [],
    concept: false,
    links: new Set(),
    index: TAG_INDEX,
  });
  const cloud = tags.map((t) => tagLink(t, paths, ["span", { class: "count" }, String(byTag.get(t)!.length)]));
  return [
    page(TAG_INDEX, { title: "タグ" }, [["p", { class: "labels tag-cloud" }, ...cloud]]),
    ...tags.map((t) => {
      const tagged = byTag.get(t)!.toSorted((a, b) => a.title.localeCompare(b.title));
      const items = tagged.map((p): ComarkNode => {
        const { description } = p.data;
        const span: ComarkNode[] = typeof description === "string" ? [["span", {}, description]] : [];
        return ["li", {}, ["a", { href: `/${encodePath(p.source)}` }, p.title], ...span];
      });
      const data = { type: "Tag", title: t };
      return page(paths.get(t)!, data, [["ul", { class: "tagged" }, ...items]]);
    }),
  ];
}

const ALERTS: Record<string, string> = {
  note: `${decorative(infoIcon)}メモ`,
  tip: `${decorative(lightbulbIcon)}ヒント`,
  important: `${decorative(chatIcon)}重要`,
  warning: `${decorative(warningIcon)}警告`,
  caution: `${decorative(octagonIcon)}注意`,
};

function footnotes(context: Context): ComarkNode[] {
  const { page } = context;
  const sources = sourcesOf(page.data);
  const notes = page.nodes.flatMap((n) => (isElement(n, "footnotes") ? (n.slice(2) as ComarkElement[]) : []));
  const cited = new Set<Source>();
  const contents = notes.map(([, { label }, ...children]) => {
    const source = sourceFor(sources, String(label));
    if (source) cited.add(source);
    return source ? sourceItem(source, context) : children;
  });
  const shown = [...page.nodes.filter((n) => !isElement(n, "footnotes")), ...contents.flat()];
  const refs = Map.groupBy(elementsByTag(shown).get("footnote-ref") ?? [], ([, { id }]) => id);
  const items = notes.map(([, { id }], i): ComarkNode => [
    "li",
    { id: `fn-${id}` },
    ...contents[i],
    ...backrefs(refs.get(id) ?? []),
  ]);
  const rest = sources.filter((s) => !cited.has(s)).map((s): ComarkNode => ["li", {}, ...sourceItem(s, context)]);
  const lists: ComarkNode[] = [
    ...(items.length > 0 ? [["ol", {}, ...items] as ComarkNode] : []),
    ...(rest.length > 0 ? [["ul", {}, ...rest] as ComarkNode] : []),
  ];
  return lists.length > 0 ? [["section", { class: "footnotes" }, ...lists]] : [];
}

const refAnchor = ([, { id, refId }]: ComarkElement) => `fnref-${id}-${refId}`;

function backrefs(refs: ComarkElement[]): ComarkNode[] {
  if (refs.length === 0) return [];
  const link = (ref: ComarkElement, text: string): ComarkNode => ["a", { href: `#${refAnchor(ref)}` }, text];
  const links =
    refs.length === 1
      ? [link(refs[0], "↩")]
      : ["↩", ...refs.flatMap((ref, i) => [" ", link(ref, String.fromCharCode(97 + i))])];
  return [" ", ["span", { class: "backrefs" }, ...links]];
}

function sourceItem(s: Source, { page, existing }: Context): ComarkNode[] {
  const { resource } = s;
  const label = String(s.title ?? s.id ?? resource);
  const title: ComarkNode = followable(resource, page.source, existing) ? ["a", { href: resource }, label] : label;
  const meta = [s.author, s["x-klevar-accessed"]].filter((v) => typeof v === "string");
  return meta.length > 0 ? [title, " ", ["span", { class: "meta" }, meta.join(" · ")]] : [title];
}

function followable(resource: string, from: string, existing: Set<string>) {
  if (hasScheme(resource)) return isHttp(resource);
  const target = linkTarget(resource, from);
  return !isErr(target) && target.val !== null && existing.has(target.val);
}

function isElement(node: ComarkNode | undefined, tag: string): node is ComarkElement {
  return Array.isArray(node) && node[0] === tag;
}

function toHtml(nodes: ComarkNode[], context: Context, separator = ""): string {
  return nodes
    .map((node, i) => {
      if (typeof node === "string") return Bun.escapeHTML(node);
      if (!isElement(node, "footnote-ref")) return element(node, context);
      const { id } = node[1];
      const open = isElement(nodes[i - 1], "footnote-ref") ? "," : "<sup>";
      const close = isElement(nodes[i + 1], "footnote-ref") ? "" : "</sup>";
      return `${open}<a href="#fn-${id}" id="${refAnchor(node)}">${id}</a>${close}`;
    })
    .join(separator);
}

function element(node: ComarkElement, context: Context): string {
  const [tag, props, ...children] = node;
  const inner = () => toHtml(children, context);
  switch (tag) {
    case null:
      return "";
    case "html":
      return children.join("");
    case "a": {
      const href = String(props.href);
      if (hasScheme(href) && !/^(?:https?|mailto):/i.test(href)) return inner();
      const classes = [props.class, linkKind(href, context)].filter(Boolean).join(" ") || undefined;
      return tagged("a", { ...props, autolink: undefined, href: rewrite(href, context), class: classes }, inner());
    }
    case "pre": {
      const { language: lang, code } = codeBlock(node);
      if (lang === "mermaid") return mermaid(code) ?? `<pre>${inner()}</pre>`;
      const id = languageOf(lang);
      return id ? highlighter.codeToHtml(code.replace(/\n$/, ""), { lang: id, ...SHIKI }) : `<pre>${inner()}</pre>`;
    }
    case "table":
      return `<div class="table">${tagged("table", props, inner())}</div>`;
    case "li":
      return props.task
        ? `<li class="task-list-item"><input type="checkbox" disabled${props.checked ? " checked" : ""}>${inner()}</li>`
        : tagged("li", props, inner());
    case "alert":
      return `<blockquote class="alert alert-${props.type}"><p class="alert-title">${ALERTS[String(props.type)]}</p>${inner()}</blockquote>`;
    case "math":
    case "math-display": {
      const tex = children.join("");
      const mathml = math(tex, tag === "math-display");
      return isErr(mathml) ? `<code>${Bun.escapeHTML(tex)}</code>` : mathml.val;
    }
  }
  return tagged(tag, props, inner());
}

function tagged(tag: string, props: Record<string, unknown>, inner: string) {
  const attrs = Object.entries(props)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${Bun.escapeHTML(String(v))}"`))
    .join("");
  return VOID.has(tag) ? `<${tag}${attrs}>` : `<${tag}${attrs}>${inner}</${tag}>`;
}

function mermaid(code: string) {
  const svg = renderMermaid(code);
  return isErr(svg) ? undefined : `<figure class="mermaid" data-source="${Bun.escapeHTML(code)}">${svg.val}</figure>`;
}

const SHIKI: CodeOptionsMultipleThemes<"catppuccin-latte" | "catppuccin-mocha"> & { transformers: ShikiTransformer[] } =
  {
    themes: { light: "catppuccin-latte", dark: "catppuccin-mocha" },
    defaultColor: "light-dark()",
    transformers: [{ pre: (node) => void delete node.properties.style }],
  };

let highlighter: Highlighter;

async function loadLanguages(langs: Set<BundledLanguage>) {
  highlighter ??= await createHighlighter({
    themes: ["catppuccin-latte", "catppuccin-mocha"],
    langs: [],
    engine: createOnigurumaEngine(import("shiki/wasm")),
  });
  await highlighter.loadLanguage(...langs);
}

function linkKind(url: string, { page, existing }: Context) {
  if (isHttp(url) || isOutside(url, page.source)) return "external";
  const target = linkTarget(url, page.source);
  return isErr(target) || (target.val?.endsWith(".md") && !existing.has(target.val)) ? "missing" : undefined;
}

function rewrite(url: string, { page, existing, sources }: Context) {
  if (isOffPage(url)) return url;
  const [raw, rest] = splitUrl(url);
  const path = raw.startsWith("/") ? posix.relative(posix.dirname(page.source), raw.slice(1)) || "." : raw;
  const target = linkTarget(url, page.source);
  const file = !isErr(target) && target.val !== null && existing.has(target.val) && !sources.has(target.val);
  return `${path.endsWith(".md") && !file && !isOutside(url, page.source) ? htmlPath(path) : path}${rest}`;
}

function navigation(pages: Page[], tagIndex: Page | undefined) {
  const bySource = new Map(pages.map((p) => [p.source, p]));
  const byDir = Map.groupBy(
    pages.filter((p) => !isIndex(p.source)).toSorted((a, b) => a.title.localeCompare(b.title)),
    (p) => posix.dirname(p.source),
  );
  const subdirs = new Map<string, Set<string>>();
  for (const { source } of pages) {
    for (let dir = posix.dirname(source); dir !== "."; dir = posix.dirname(dir)) {
      subdirs.getOrInsertComputed(posix.dirname(dir), () => new Set()).add(dir);
    }
  }
  return (current: Page, sections: string) => {
    const from = posix.dirname(htmlPath(current.source));
    const link = (p: Page) => {
      const attrs = p === current ? ' aria-current="page"' : "";
      const a = `<a href="${up(from)}${Bun.escapeHTML(encodePath(htmlPath(p.source)))}"${attrs}>${Bun.escapeHTML(p.title)}</a>`;
      return p === current ? `${a}${sections}` : a;
    };
    const tree = (dir: string): string => {
      const items = [
        ...[...(subdirs.get(dir) ?? [])].sort().map((d) => {
          const index = bySource.get(posix.join(d, INDEX));
          return `<li class="dir">${index ? link(index) : `<span>${Bun.escapeHTML(basename(d))}</span>`}${tree(d)}</li>`;
        }),
        ...(byDir.get(dir) ?? []).map((p) => `<li>${link(p)}</li>`),
      ];
      return items.length > 0 ? `<ul>${items.join("")}</ul>` : "";
    };
    const home = bySource.get(INDEX);
    const tags = tagIndex ? `<ul><li class="dir">${link(tagIndex)}</li></ul>` : "";
    return `${home ? `<div class="home">${link(home)}</div>` : ""}<div class="pages">${tree(".")}${tags}</div>`;
  };
}

function up(dir: string) {
  return dir === "." ? "" : `${posix.relative(dir, ".")}/`;
}

function toc(headings: ComarkHeading[], props: Record<string, unknown>): ComarkNode[] {
  const items = headings
    .filter((h) => h.level === 2 || h.level === 3)
    .map((h): ComarkNode => ["li", { class: h.level === 3 ? "h3" : undefined }, ["a", { href: `#${h.id}` }, h.text]]);
  return items.length > 0 ? [["ul", props, ...items]] : [];
}

function notFound(home: Page | undefined) {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>404${home ? ` | ${Bun.escapeHTML(home.title)}` : ""}</title>
<style>
:root { color-scheme: light dark; font-family: ${FONTS.sans}; color: light-dark(oklch(0.25 0.01 65), oklch(0.88 0.008 85)); background: light-dark(oklch(0.965 0.006 85), oklch(0.165 0.008 70)); }
body { display: grid; place-content: center; min-block-size: 100dvb; margin: 0; text-align: center; }
h1 { margin: 0; font-size: 3rem; }
</style>
</head>
<body>
<h1>404</h1>
<p>ページが見つかりません</p>
</body>
</html>
`;
}

function aside(context: Context) {
  const list = toc(context.page.headings, {});
  return list.length > 0 ? `${toHtml([["aside", { class: "toc", "aria-label": "目次" }, ...list]], context)}\n` : "";
}
