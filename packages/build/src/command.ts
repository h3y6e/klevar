import { existsSync } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";

import { directoryFailure } from "@klevar/core/bundle";
import { fail } from "@klevar/core/cli";
import { define } from "gunshi";
import { isErr } from "option-t/plain_result";

import { preview } from "./serve.ts";
import { MARKER, renderSite, writeSite } from "./site.ts";

export const build = define({
  name: "build",
  description: "Convert a wiki bundle into a static site (writes files)",
  args: {
    dir: { type: "positional", default: "docs", description: "Bundle directory" },
    out: {
      type: "string",
      default: "_site",
      env: "KLEVAR_OUT",
      description: "Output directory (replaced only if klevar created it)",
    },
    dryRun: {
      type: "boolean",
      toKebab: true,
      env: "KLEVAR_DRY_RUN",
      description: "Print the files that would be written, without writing anything",
    },
    serve: {
      type: "boolean",
      env: "KLEVAR_SERVE",
      description: "Serve from memory on 127.0.0.1, rebuilding and reloading the browser on changes (writes nothing)",
    },
    port: { type: "number", default: 4000, env: "KLEVAR_PORT", description: "Port for --serve" },
  },
  examples: `# Write docs/ to _site/
$ klevar build
# Preview with live reload
$ klevar build --serve
# List the files that would be written
$ klevar build --dry-run`,
  run: async (ctx) => {
    const { dir, out, dryRun, serve, port } = ctx.values;
    const missing = directoryFailure(dir, "klevar build <bundle-dir>");
    if (missing) return fail(missing, 2);
    if (serve) {
      const site = await renderSite(dir, { live: true });
      return isErr(site) ? fail(site.err, 1) : preview(dir, site.val, port);
    }
    const [source, target] = await Promise.all([physical(dir), physical(out)]);
    if (source === target || source.startsWith(target + sep) || target.startsWith(source + sep)) {
      return fail(
        {
          code: "out-overlaps-dir",
          message: `One of ${out} and ${dir} contains the other`,
          fix: `klevar build ${dir} --out <dir-outside-the-bundle>`,
        },
        2,
      );
    }
    const existing = await stat(out).catch(() => null);
    if (existing && !(await Bun.file(join(out, MARKER)).exists())) {
      return fail(
        {
          code: "out-not-klevar",
          message: `${out} already exists and was not created by klevar`,
          fix: `klevar build ${dir} --out <new-dir>`,
        },
        1,
      );
    }

    const site = await renderSite(dir);
    if (isErr(site)) return fail(site.err, 1);
    if (dryRun) {
      if (existing) console.log(`Would replace ${out}/`);
      for (const path of [MARKER, ...site.val.keys()]) console.log(join(out, path));
      return;
    }
    await writeSite(out, site.val);
    console.error(`Wrote ${site.val.size} files to ${out}/`);
  },
});

async function physical(path: string): Promise<string> {
  const absolute = resolve(path);
  if (existsSync(absolute)) return realpath(absolute);
  return join(await physical(dirname(absolute)), basename(absolute));
}
