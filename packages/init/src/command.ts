import { define } from "gunshi";

import { apply, plan } from "./init.ts";

export const init = define({
  name: "init",
  description: "Start a wiki bundle and declare it in AGENTS.md (writes files)",
  args: {
    dir: { type: "positional", default: "docs", description: "Bundle directory" },
    dryRun: {
      type: "boolean",
      toKebab: true,
      env: "KLEVAR_DRY_RUN",
      description: "Print the changes that would be made, without writing anything",
    },
    json: { type: "boolean", env: "KLEVAR_JSON", description: "Print the changes as JSON" },
  },
  examples: `# Start docs/ and declare it in AGENTS.md
$ klevar init
# Start a wiki in wiki/
$ klevar init wiki
# Show what would change
$ klevar init --dry-run`,
  run: async (ctx) => {
    const { dir, dryRun, json } = ctx.values;
    const changes = plan(dir.replace(/\/+$/, ""));
    if (!dryRun) await apply(changes);
    if (json) {
      console.log(
        JSON.stringify({ changes: changes.map(({ path, action }) => ({ path, action })), dry_run: !!dryRun }, null, 2),
      );
      return;
    }
    const verb = {
      create: dryRun ? "Would create" : "Created",
      append: dryRun ? "Would append to" : "Appended to",
      skip: "Kept",
    };
    for (const { path, action } of changes) console.log(`${verb[action]} ${path}`);
  },
});
