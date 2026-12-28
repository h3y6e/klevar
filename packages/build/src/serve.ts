import { statSync } from "node:fs";
import { join } from "node:path";

import { bundleFiles, type Failure } from "@klevar/core/bundle";
import { formatFailure } from "@klevar/core/cli";
import type { Nullable } from "option-t/nullable";
import { isErr } from "option-t/plain_result";
import { tryCatchIntoResult } from "option-t/plain_result/try_catch";

import { renderSite } from "./site.ts";

export async function preview(dir: string, port: number): Promise<Nullable<Failure>> {
  let built = bundleState(dir);
  const initial = await renderSite(dir, { live: true });
  if (isErr(initial)) return initial.err;
  let site = initial.val;
  const clients = new Set<ReadableStreamDefaultController>();
  const hosts = new Set<string>();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    idleTimeout: 0,
    fetch: (request) => {
      if (!hosts.has(request.headers.get("host") ?? "")) return new Response("forbidden", { status: 403 });
      const { pathname } = new URL(request.url);
      const decoded = tryCatchIntoResult(() => decodeURIComponent(pathname));
      if (isErr(decoded)) return new Response("bad request", { status: 400 });
      const path = decoded.val;
      if (path === "/_klevar/events") {
        let client: ReadableStreamDefaultController;
        const stream = new ReadableStream({
          start: (c) => void clients.add((client = c)),
          cancel: () => void clients.delete(client),
        });
        return new Response(stream, { headers: { "content-type": "text/event-stream" } });
      }
      const key = path.slice(1);
      if (!path.endsWith("/") && site.has(`${key}/index.html`)) return Response.redirect(`${pathname}/`, 302);
      const file = key === "" || path.endsWith("/") ? `${key}index.html` : key;
      const content = site.get(file);
      if (content === undefined) {
        return new Response(site.get("404.html"), {
          status: 404,
          headers: { "content-type": "text/html;charset=utf-8" },
        });
      }
      return new Response(content, { headers: { "content-type": Bun.file(file).type } });
    },
  });
  hosts.add(`127.0.0.1:${server.port}`).add(`localhost:${server.port}`);

  const rebuild = async () => {
    const rendered = await renderSite(dir, { live: true });
    if (isErr(rendered)) return console.error(formatFailure(rendered.err));
    site = rendered.val;
    for (const c of clients) c.enqueue("data: reload\n\n");
    console.error(`Rebuilt ${site.size} files`);
  };
  console.error(`Serving at ${server.url} (Ctrl-C to stop)`);

  for (let previous = built; ;) {
    await Bun.sleep(100);
    const current = bundleState(dir);
    const settled = current === previous;
    previous = current;
    if (!settled || current === built) continue;
    built = current;
    await rebuild().catch((error) =>
      console.error(`error: rebuild failed: ${error instanceof Error ? error.message : error}`),
    );
  }
}

function bundleState(dir: string) {
  const state = tryCatchIntoResult(() =>
    bundleFiles(dir).map((file) => {
      const stats = statSync(join(dir, file), { bigint: true, throwIfNoEntry: false });
      return [file, stats?.ino, stats?.size, stats?.ctimeNs].join("\0");
    }),
  );
  return isErr(state) ? String(state.err) : state.val.join("\n");
}
