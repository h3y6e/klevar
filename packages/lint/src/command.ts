import { fail } from "@klevar/core/cli";
import { define } from "gunshi";
import { isErr } from "option-t/plain_result";

import { check, type Diagnostic, RULES } from "./check.ts";

const FORMATS = ["default", "json", "github"] as const;

export const lint = define({
  name: "lint",
  description: "Check a wiki bundle (read-only)",
  args: {
    dir: { type: "positional", default: "docs", description: "Bundle directory" },
    format: {
      type: "enum",
      short: "f",
      choices: FORMATS,
      env: "KLEVAR_FORMAT",
      description: "Output format (github by default in GitHub Actions)",
    },
    json: { type: "boolean", conflicts: "format", env: "KLEVAR_JSON", description: "Same as --format json" },
    denyWarnings: {
      type: "boolean",
      toKebab: true,
      env: "KLEVAR_DENY_WARNINGS",
      description: "Exit with code 1 if there are warnings",
    },
  },
  examples: `# Check docs/
$ klevar lint
# Check another bundle
$ klevar lint wiki
# Print machine-readable output
$ klevar lint --json`,
  run: async (ctx) => {
    const { dir, json } = ctx.values;
    const format = json
      ? "json"
      : (ctx.values.format ?? (process.env.GITHUB_ACTIONS === "true" ? "github" : "default"));

    const result = await check(dir);
    if (isErr(result)) {
      if (format !== "json") return fail(result.err, 2);
      console.log(JSON.stringify({ error: result.err }, null, 2));
      process.exitCode = 2;
      return;
    }
    const { diagnostics, files } = result.val;
    const errors = diagnostics.filter((d) => d.severity === "error").length;
    const warnings = diagnostics.length - errors;

    if (format === "json") {
      console.log(
        JSON.stringify({ diagnostics, number_of_files: files, number_of_rules: Object.keys(RULES).length }, null, 2),
      );
    } else {
      for (const d of diagnostics) console.log(format === "github" ? github(d) : plain(d));
      console.error(`Checked ${files} files: ${errors} errors, ${warnings} warnings`);
    }

    const { denyWarnings } = ctx.values;
    if (errors > 0 || (denyWarnings && warnings > 0)) {
      process.exitCode = 1;
    }
  },
});

function plain(d: Diagnostic) {
  return `${d.filename}: ${d.severity} ${d.code}: ${d.message}`;
}

function github(d: Diagnostic) {
  const data = (s: string) => s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  const property = (s: string) => data(s).replace(/:/g, "%3A").replace(/,/g, "%2C");
  return `::${d.severity} file=${property(d.filename)},title=${property(d.code)}::${data(d.message)}`;
}
