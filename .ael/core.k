import ael
import ael.impl
import ael.ref

ael.Component("core") {
    title = "Shared core"
    runtime = "bun_workspace_package"
    statement = "Provides the bundle reading, Markdown parsing, value validation, and failure reporting that the command packages share."
    consumes = [ref.interface("okf_bundle")]
    uses = [
        ael.Use(ref.component("md4x")) { purpose = "Parses page bodies into a syntax tree." }
        ael.Use(ref.component("yaml")) { purpose = "Parses frontmatter and exposes its errors." }
        ael.Use(ref.component("shiki")) { purpose = "Decides which code languages can be highlighted." }
        ael.Use(ref.component("temml")) { purpose = "Converts math to MathML." }
        ael.Use(ref.component("pele")) { purpose = "Renders mermaid diagrams to SVG." }
    ]
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("core_is_a_leaf")] }
        ael.Forbid(ref.component("build")) { per = [ref.decision("core_is_a_leaf")] }
        ael.Forbid(ref.component("init")) { per = [ref.decision("core_is_a_leaf")] }
        ael.Forbid(ref.component("lint")) { per = [ref.decision("core_is_a_leaf")] }
    ]
}

ael.Operation(ref.component("core"), "read_markdown") {
    title = "Read Markdown files"
    statement = "Reads the Markdown files of a bundle and parses each into frontmatter, syntax tree, headings, and elements by tag."
    effects = { has = ["io"] }
    post = ["A file with invalid frontmatter is returned with the error in place of the data, so the caller decides how to fail."]
}

ael.Operation(ref.component("core"), "report_failure") {
    title = "Report a failure"
    statement = "Prints a failure as an error line with its code and a fix line, and sets the process exit code."
    effects = { has = ["io"] }
    post = ["stderr holds `error[<code>]: <message>` followed by `fix: <fix>`."]
}

ael.Decision("frontmatter_parsed_with_yaml_package") {
    title = "Frontmatter parsed with yaml"
    statement = "Core parses frontmatter with the yaml package, which also reports the duplicate keys."
    rationale = "Bun.YAML silently keeps the last duplicate key; the yaml package replaced it together with the line-based duplicate check."
    governs = [ref.component("core").operation("read_markdown"), ref.component("yaml"), ref.requirement("frontmatter_invalid")]
}

ael.Decision("unreadable_generated_time_means_unverified") {
    title = "Unreadable time means unverified"
    statement = "A page whose generated entry has no readable time has no current verification."
    rationale = "Leaving no verification current is the lower and safe tier of trust."
    governs = [ref.component("core")]
}

impl.Bind(ref.component("core")) {
    owns = [impl.glob("packages/core/**")]
    code = [impl.symbol("currentVerification", "packages/core/src/semantics.ts", purpose = "Returns no verification when generated.at cannot be read, and otherwise the newest one not older than it.")]
}

impl.Bind(ref.component("core").operation("read_markdown")) {
    code = [
        impl.symbol("readMarkdown", "packages/core/src/markdown.ts", purpose = "Reads and parses every Markdown file of the bundle.")
        impl.symbol("parse", "packages/core/src/markdown.ts", purpose = "Splits frontmatter from the body and parses both.")
    ]
    verified_by = [impl.symbol("frontmatter::2_frontmatter_frontmatter_invalid", "packages/lint/src/check.test.ts", purpose = "Checks frontmatter with one key written twice and asserts the only code is frontmatter-invalid.")]
}

impl.Bind(ref.component("core").operation("report_failure")) {
    code = [
        impl.symbol("fail", "packages/core/src/cli.ts", purpose = "Prints the failure and sets the exit code.")
        impl.symbol("formatFailure", "packages/core/src/cli.ts", purpose = "Formats the error and fix lines.")
    ]
    verified_by = [impl.symbol("build::bundle_directory_build_dir_not_found_fix_stderr_exit_2", "apps/cli/src/main.test.ts", purpose = "Runs build on a missing directory and asserts the error[dir-not-found] line and the fix line on stderr and exit code 2.")]
}
