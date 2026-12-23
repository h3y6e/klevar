import type { Nullable } from "option-t/nullable";
import { isErr } from "option-t/plain_result";

import { linkTarget } from "./bundle.ts";
import { type ComarkElement, entriesOf, type Frontmatter, isMapping, sourcesOf } from "./markdown.ts";
import { parseTimestamp } from "./values.ts";

export const SYNONYMS = "x-klevar-synonyms";

export function synonymsOf(data: Nullable<Frontmatter>) {
  const names = data?.[SYNONYMS];
  return Array.isArray(names) ? names.filter((name) => typeof name === "string") : [];
}

export const isDeprecated = (data: Nullable<Frontmatter>) => data?.status === "deprecated";

export function pathFieldsOf(data: Frontmatter): [field: string, path: string][] {
  const nested = (key: string) => (isMapping(data[key]) ? data[key].resource : undefined);
  const fields: [string, unknown][] = [
    ["resource", data.resource],
    ["superseded_by", data.superseded_by],
    ["computation", data.computation],
    ["executor.resource", nested("executor")],
    ["attester.resource", nested("attester")],
    ...sourcesOf(data)
      .filter((s) => !/\s/.test(s.resource))
      .map((s): [string, unknown] => [`source ${s.id} resource`, s.resource]),
  ];
  return fields.filter((field): field is [string, string] => typeof field[1] === "string");
}

type Linking = { source: string; data: Nullable<Frontmatter>; elements: Map<string, ComarkElement[]> };

export function linkedFiles({ source, data, elements }: Linking) {
  const urls = [
    ...(elements.get("a") ?? []).map(([, { href }]) => String(href)),
    ...pathFieldsOf(data ?? {}).map(([, path]) => path),
  ];
  const targets = urls.map((url) => linkTarget(url, source));
  return new Set(targets.flatMap((target) => (isErr(target) || target.val === null ? [] : [target.val])));
}

type Verification = { by: unknown; at: string };

export function currentVerification(data: Frontmatter): Verification | undefined {
  const { generated } = data;
  const changed = generated === undefined ? -Infinity : parseTimestamp(isMapping(generated) ? generated.at : undefined);
  if (changed === undefined) return undefined;
  const current = entriesOf(data, "verified")
    .filter((event): event is Verification => {
      if (!isMapping(event) || event.by === undefined) return false;
      const at = parseTimestamp(event.at);
      return at !== undefined && at >= changed;
    })
    .sort((a, b) => parseTimestamp(b.at)! - parseTimestamp(a.at)!);
  return current.find(({ by }) => /^human:\S/.test(String(by))) ?? current[0];
}
