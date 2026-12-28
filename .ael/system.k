import ael
import ael.impl
import ael.ref

ael.Component("cli") {
    title = "Command-line entry point"
    runtime = "bun_executable"
    statement = "Composes the init, lint, and build commands into the klevar executable and reports unexpected errors."
    uses = [
        ael.Use(ref.component("build")) { purpose = "Registers the build command as a subcommand." }
        ael.Use(ref.component("init")) { purpose = "Registers the init command as a subcommand." }
        ael.Use(ref.component("lint")) { purpose = "Registers the lint command as a subcommand." }
    ]
}

ael.Component("build") {
    title = "Build command"
    runtime = "bun_workspace_package"
    statement = "Converts a wiki bundle into a static site and serves a live-reloading preview from memory."
    uses = [
        ael.Use(ref.component("core")) { purpose = "Reads the bundle, renders Markdown, and reports failures." }
    ]
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("cli_composes_commands")] }
        ael.Forbid(ref.component("init")) { per = [ref.decision("commands_share_only_core")] }
        ael.Forbid(ref.component("lint")) { per = [ref.decision("commands_share_only_core")] }
    ]
}

ael.Component("init") {
    title = "Init command"
    runtime = "bun_workspace_package"
    statement = "Starts a wiki bundle by writing its root index and declaring the bundle in AGENTS.md."
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("cli_composes_commands")] }
        ael.Forbid(ref.component("build")) { per = [ref.decision("commands_share_only_core")] }
        ael.Forbid(ref.component("lint")) { per = [ref.decision("commands_share_only_core")] }
    ]
}

ael.Component("lint") {
    title = "Lint command"
    runtime = "bun_workspace_package"
    statement = "Checks a wiki bundle without writing and reports diagnostics in plain, JSON, or GitHub annotation format."
    uses = [
        ael.Use(ref.component("core")) { purpose = "Reads the bundle, parses pages, validates values, and reports failures." }
    ]
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("cli_composes_commands")] }
        ael.Forbid(ref.component("build")) { per = [ref.decision("commands_share_only_core")] }
        ael.Forbid(ref.component("init")) { per = [ref.decision("commands_share_only_core")] }
    ]
}

ael.Component("core") {
    title = "Shared core"
    runtime = "bun_workspace_package"
    statement = "Provides the bundle reading, Markdown parsing, value validation, and failure reporting that the command packages share."
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("core_is_a_leaf")] }
        ael.Forbid(ref.component("build")) { per = [ref.decision("core_is_a_leaf")] }
        ael.Forbid(ref.component("init")) { per = [ref.decision("core_is_a_leaf")] }
        ael.Forbid(ref.component("lint")) { per = [ref.decision("core_is_a_leaf")] }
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

impl.Bind(ref.component("cli")) { owns = [impl.glob("apps/cli/**")] }
impl.Bind(ref.component("build")) { owns = [impl.glob("packages/build/**")] }
impl.Bind(ref.component("core")) { owns = [impl.glob("packages/core/**")] }
impl.Bind(ref.component("init")) { owns = [impl.glob("packages/init/**")] }
impl.Bind(ref.component("lint")) { owns = [impl.glob("packages/lint/**")] }
