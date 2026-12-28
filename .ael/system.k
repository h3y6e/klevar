import ael
import ael.impl
import ael.ref

ael.Requirement("scaffold_bundle") {
    title = "Start a wiki bundle"
    statement = "A maintainer can start a wiki bundle in a repository and declare it to agents with one command."
}

ael.Requirement("check_bundle") {
    title = "Check a wiki bundle"
    statement = "Maintainers and CI can check a wiki bundle and receive every finding as a diagnostic with a code and severity."
}

ael.Requirement("publish_static_site") {
    title = "Publish a static site"
    statement = "A maintainer can convert a wiki bundle into a static site that any file host can serve."
}

ael.Requirement("preview_site") {
    title = "Preview while writing"
    statement = "A writer can preview the site locally and see each change to the bundle without rebuilding by hand."
}

ael.Constraint("okf_v0_3") {
    title = "OKF v0.3 bundles"
    category = "compatibility"
    statement = "The bundles klevar starts, checks, and converts follow version 0.3 of the Open Knowledge Format."
    scope = [ref.interface("okf_bundle"), ref.component("init"), ref.component("lint"), ref.component("build")]
}

ael.Interface("command_line") {
    title = "klevar commands"
    mechanism = "api"
    statement = "People, agents, and CI run the init, lint, and build subcommands and read their output and exit codes."
    description = "Exit code 0 means success. Code 2 means the invocation cannot run: invalid arguments, a bundle directory that does not exist, or an output directory that overlaps the bundle. Code 1 means the run failed: lint found errors, or warnings under --deny-warnings; build could not render or refused to replace a directory it did not create; or an unexpected error was caught. A failure that stops a command before it does its work prints `error[<code>]: <message>` and a `fix:` line on stderr; under lint --json it is an error object on stdout instead. Lint findings are printed as diagnostics, and an unexpected error prints `error: <message>`."
}

ael.Interface("okf_bundle") {
    title = "OKF bundle"
    mechanism = "format"
    compatibility = "OKF v0.3"
    statement = "A wiki bundle is a directory of Markdown files whose frontmatter and reserved files follow the Open Knowledge Format."
}

ael.Interface("static_site") {
    title = "Static site directory"
    mechanism = "format"
    statement = "The build output is a directory of HTML pages, copied files, a 404 page, and klevar's own assets under _klevar/."
    description = "A .klevar marker file at the root records that klevar created the directory."
}

ael.Component("gunshi") {
    external = True
    title = "Gunshi"
    statement = "Gunshi and its plugins define the commands, parse arguments, read environment variables, and render usage and suggestions."
}

ael.Component("md4x") {
    external = True
    title = "MD4x"
    statement = "MD4x parses Markdown with GFM extensions into the Comark syntax tree that lint and build walk."
}

ael.Component("yaml") {
    external = True
    title = "YAML parser"
    statement = "The yaml package parses page frontmatter into a document that exposes duplicate keys and syntax errors."
}

ael.Component("shiki") {
    external = True
    title = "Shiki"
    statement = "Shiki supplies the list of highlightable code languages and highlights code blocks for the light and dark themes."
}

ael.Component("temml") {
    external = True
    title = "Temml"
    statement = "Temml converts TeX math to MathML and supplies the math font and stylesheet the site embeds."
}

ael.Component("pele") {
    external = True
    title = "Pele"
    statement = "Pele parses and renders mermaid diagrams to SVG and supplies the script that mounts them in the browser."
}

ael.Component("kiso_css") {
    external = True
    title = "kiso.css"
    statement = "kiso.css supplies the base stylesheet that the site's own stylesheet builds on."
}

ael.Component("phosphor_icons") {
    external = True
    title = "Phosphor icons"
    statement = "Phosphor supplies the SVG icons the site shows on alerts and the sidebar controls."
}

impl.Bind(ref.component("gunshi")) { packages = ["gunshi", "@gunshi/plugin-suggestion", "@h3y6e/gunshi-plugin-env", "@h3y6e/gunshi-plugin-usage"] }
impl.Bind(ref.component("md4x")) { packages = ["md4x/standalone"] }
impl.Bind(ref.component("yaml")) { packages = ["yaml"] }
impl.Bind(ref.component("shiki")) { packages = ["shiki", "shiki/langs", "shiki/engine/oniguruma"] }
impl.Bind(ref.component("temml")) { packages = ["temml", "temml/dist/Temml.woff2", "temml/dist/Temml-Local.css"] }
impl.Bind(ref.component("pele")) { packages = ["pele", "pele/global"] }
impl.Bind(ref.component("kiso_css")) { packages = ["kiso.css"] }
impl.Bind(ref.component("phosphor_icons")) {
    packages = [
        "@phosphor-icons/core/assets/bold/chat-centered-text-bold.svg"
        "@phosphor-icons/core/assets/bold/info-bold.svg"
        "@phosphor-icons/core/assets/bold/lightbulb-bold.svg"
        "@phosphor-icons/core/assets/bold/warning-bold.svg"
        "@phosphor-icons/core/assets/bold/warning-octagon-bold.svg"
        "@phosphor-icons/core/assets/regular/sidebar-simple.svg"
    ]
}

ael.Decision("core_is_a_leaf") {
    title = "Core is a leaf"
    statement = "The core package imports no other workspace package, while the build, init, and lint packages depend on it."
    rationale = "The build and lint sources and the tests of all three command packages import core, so an import from core into any of them closes a cycle."
    governs = [ref.component("core")]
}

ael.Decision("commands_share_only_core") {
    title = "Commands share only core"
    statement = "The build, init, and lint packages import no workspace package other than core."
    rationale = "Each command package exports only the command defined in its src/command.ts, so a sibling has nothing to import but a whole command."
    governs = [ref.component("build"), ref.component("init"), ref.component("lint")]
}

ael.Decision("cli_composes_commands") {
    title = "CLI composes commands"
    statement = "Only apps/cli composes the init, lint, and build commands into the klevar executable."
    rationale = "apps/cli declares a bin and no exports, and its main.ts registers the three commands as subcommands, so no package can import it by package name."
    governs = [ref.component("cli"), ref.component("build"), ref.component("init"), ref.component("lint")]
}

ael.Decision("untyped_markdown_is_not_a_page") {
    title = "Untyped Markdown is no page"
    statement = "A Markdown file without a type in its frontmatter is not a page: lint warns and build copies it unchanged."
    description = "index.md is always rendered, with or without a type. Lint does not warn for log.md, AGENTS.md, or files under raw/, and build leaves an untyped AGENTS.md out of the site."
    rationale = "The choice was made so that bundles conform to OKF v0.3."
    motivated_by = [ref.constraint("okf_v0_3")]
    governs = [ref.component("core"), ref.component("lint"), ref.component("build"), ref.requirement("not_a_concept")]
}

ael.Decision("synonyms_under_klevar_prefix") {
    title = "Prefixed synonyms key"
    statement = "A concept page lists its other names under the x-klevar-synonyms frontmatter key."
    rationale = "OKF asks producers to prefix the keys they add themselves."
    motivated_by = [ref.constraint("okf_v0_3")]
    governs = [ref.component("core"), ref.requirement("synonyms_malformed")]
}

ael.Decision("gunshi_release_candidate") {
    title = "Gunshi release candidate"
    statement = "klevar depends on gunshi and @gunshi/plugin-suggestion at 1.0.0-rc.13 instead of the version the latest dist-tag names."
    rationale = "1.0.0-rc.13 is the newest published version, although the latest dist-tag points to 0.37.3."
    governs = [ref.component("gunshi")]
}
