#!/usr/bin/env bun
import { suggestion } from "@gunshi/plugin-suggestion";
import env from "@h3y6e/gunshi-plugin-env";
import usage from "@h3y6e/gunshi-plugin-usage";
import { build } from "@klevar/build";
import { init } from "@klevar/init";
import { lint } from "@klevar/lint";
import { cli, define, plugin } from "gunshi";

import pkg from "../package.json";

const root = define({ name: "klevar" });

const debug = plugin({
  id: "klevar:debug",
  setup: (ctx) => {
    ctx.addGlobalOption("debug", {
      type: "boolean",
      env: "KLEVAR_DEBUG",
      description: "Print a traceback on unexpected errors",
    });
    ctx.decorateCommand((run) => async (c) => {
      try {
        return await run(c);
      } catch (error) {
        if (c.values.debug) throw error;
        console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
        console.error("Run again with --debug to see the traceback");
        process.exitCode = 1;
      }
    });
  },
});

await cli(process.argv.slice(2), root, {
  name: "klevar",
  version: pkg.version,
  description: "Check Markdown wiki bundles and convert them into static sites",
  subCommands: { init, lint, build },
  strictPositionals: true,
  validationErrorExitCode: 2,
  renderHeader: null,
  plugins: [env(), debug, suggestion(), usage()],
});
