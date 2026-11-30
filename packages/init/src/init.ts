import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

export type Change = { path: string; action: "create" | "append" | "skip"; content: string };

export function plan(dir: string, { cwd = process.cwd() }: { cwd?: string } = {}): Change[] {
  const name = basename(cwd);
  const index = `---\nokf_version: "0.3"\ntitle: ${JSON.stringify(name)}\n---\n\n# ${name}\n\n## CONTEXT\n`;
  const section = `<important if="you are reading or writing anything under \`${dir}/\`">\n- \`${dir}/\` is a klevar wiki.\n</important>\n`;
  const indexPath = join(dir, "index.md");
  const agentsPath = join(cwd, "AGENTS.md");
  const agents = existsSync(agentsPath) ? readFileSync(agentsPath, "utf8") : undefined;
  return [
    { path: indexPath, action: existsSync(resolve(cwd, indexPath)) ? "skip" : "create", content: index },
    agents === undefined
      ? { path: "AGENTS.md", action: "create", content: section }
      : agents.includes(`\`${dir}/\` is a klevar wiki`)
        ? { path: "AGENTS.md", action: "skip", content: "" }
        : { path: "AGENTS.md", action: "append", content: `${agents.endsWith("\n") ? "\n" : "\n\n"}${section}` },
  ];
}

export async function apply(changes: Change[], cwd = process.cwd()) {
  for (const { path, action, content } of changes) {
    const file = Bun.file(resolve(cwd, path));
    if (action === "create") await Bun.write(file, content);
    if (action === "append") await Bun.write(file, (await file.text()) + content);
  }
}
