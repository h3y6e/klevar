import ael
import ael.impl
import ael.ref

ael.Component("init") {
    title = "Init command"
    runtime = "bun_workspace_package"
    statement = "Starts a wiki bundle by writing its root index and declaring the bundle in AGENTS.md."
    implements = [ref.interface("command_line")]
    satisfies = [ref.requirement("scaffold_bundle")]
    preserves = [ref.invariant("init_keeps_existing_content"), ref.invariant("init_is_idempotent")]
    uses = [
        ael.Use(ref.component("gunshi")) { purpose = "Defines the init command and its arguments." }
    ]
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("cli_composes_commands")] }
        ael.Forbid(ref.component("build")) { per = [ref.decision("commands_share_only_core")] }
        ael.Forbid(ref.component("lint")) { per = [ref.decision("commands_share_only_core")] }
    ]
}

ael.Invariant("init_keeps_existing_content") {
    title = "Init keeps existing content"
    category = "safety"
    statement = "Init never replaces an existing index.md and only appends its section to an existing AGENTS.md."
    scope = [ref.component("init")]
}

ael.Invariant("init_is_idempotent") {
    title = "Init is idempotent"
    category = "consistency"
    statement = "Planning init again after it was applied yields no change to index.md or AGENTS.md."
    scope = [ref.component("init")]
}

ael.Operation(ref.component("init"), "plan") {
    title = "Plan the scaffold"
    statement = "Decides for index.md and AGENTS.md whether init creates the file, appends to it, or skips it."
    effects = { has = ["io"] }
    post = [
        "index.md is created only when it does not exist."
        "AGENTS.md is created when missing, skipped when it already declares the bundle, and appended to otherwise."
    ]
    satisfies = [ref.requirement("scaffold_bundle")]
    preserves = [ref.invariant("init_keeps_existing_content"), ref.invariant("init_is_idempotent")]
}

ael.Operation(ref.component("init"), "apply") {
    title = "Apply the scaffold"
    statement = "Writes each planned create and append to disk and leaves skipped files untouched."
    effects = { has = ["io"] }
    satisfies = [ref.requirement("scaffold_bundle")]
    preserves = [ref.invariant("init_keeps_existing_content")]
}

ael.Operation(ref.component("init"), "run_init") {
    title = "Run the init command"
    statement = "Plans the scaffold, applies it unless --dry-run is set, and prints each change as text or JSON."
    interface = ref.interface("command_line")
    calls = [ref.component("init").operation("plan"), ref.component("init").operation("apply")]
    effects = { has = ["io"] }
    satisfies = [ref.requirement("scaffold_bundle")]
}

ael.Decision("init_writes_only_the_scaffold") {
    title = "Init writes only the scaffold"
    statement = "Init writes only the root index.md and the wiki section of AGENTS.md and creates no page types."
    rationale = "Page types come with the first page."
    rejected_alternatives = {
        bootstrap_skill = "Setting up a wiki is fixed file creation, which the init command already does without an agent skill."
    }
    motivated_by = [ref.requirement("scaffold_bundle")]
    governs = [ref.component("init")]
}

impl.Bind(ref.component("init")) { owns = [impl.glob("packages/init/**")] }

impl.Bind(ref.component("init").operation("plan")) {
    code = [
        impl.symbol("plan", "packages/init/src/init.ts", purpose = "Compares the scaffold with the files on disk and returns one change per file.")
        impl.symbol("Change", "packages/init/src/init.ts", purpose = "A planned change: path, action (create, append, or skip), and content.")
    ]
}

impl.Bind(ref.component("init").operation("apply")) {
    code = [impl.symbol("apply", "packages/init/src/init.ts", purpose = "Writes created files and appended content.")]
}

impl.Bind(ref.component("init").operation("run_init")) {
    code = [impl.symbol("init", "packages/init/src/command.ts", purpose = "Command definition whose run handler plans, applies, and prints.")]
    verified_by = [
        impl.symbol("init::init_dry_run_would_create_stdout", "apps/cli/src/main.test.ts", purpose = "Runs init --dry-run in an empty directory and asserts the Would create lines and that no file exists afterwards.")
        impl.symbol("init::init_created_index_md_agents_md_kept", "apps/cli/src/main.test.ts", purpose = "Runs init twice and asserts the Created lines, the two files, and the Kept lines of the second run.")
        impl.symbol("init::init_dry_run_json_changes_dry_run_json_stdout", "apps/cli/src/main.test.ts", purpose = "Runs init --dry-run --json over an existing AGENTS.md and asserts the changes and dry_run of the parsed stdout.")
    ]
    unverified = [impl.Gap { reason = "No test runs the init command over an existing AGENTS.md without --dry-run, so the Appended to line is untested; none sets KLEVAR_DRY_RUN or KLEVAR_JSON." }]
}

impl.Bind(ref.requirement("scaffold_bundle")) {
    verified_by = [
        impl.symbol("init::okf_index_md_agents_md_wiki", "packages/init/src/init.test.ts", purpose = "Applies the plan in an empty repository and asserts the exact content of docs/index.md and AGENTS.md.")
        impl.symbol("init::init_created_index_md_agents_md_kept", "apps/cli/src/main.test.ts", purpose = "Runs the init command in an empty directory and asserts it writes docs/index.md and AGENTS.md.")
    ]
}

impl.Bind(ref.invariant("init_keeps_existing_content")) {
    verified_by = [impl.symbol("init::agents_md_wiki_index_md", "packages/init/src/init.test.ts", purpose = "Applies the plan over an existing AGENTS.md and index.md and asserts the index is unchanged and the section follows the old AGENTS.md text.")]
}

impl.Bind(ref.invariant("init_is_idempotent")) {
    verified_by = [
        impl.file("packages/init/src/init.test.ts", purpose = "The last test plans init a second time and asserts both actions are skip; its title has no ASCII word, so it has no symbol to anchor.")
        impl.symbol("init::init_created_index_md_agents_md_kept", "apps/cli/src/main.test.ts", purpose = "Runs the init command twice and asserts the second run prints Kept for both files.")
    ]
}

impl.Bind(ref.constraint("okf_v0_3")) {
    verified_by = [impl.symbol("init::okf_index_md_agents_md_wiki", "packages/init/src/init.test.ts", purpose = "Asserts the index.md that init writes declares okf_version \"0.3\".")]
    unverified = [impl.Gap { reason = "No test runs the official OKF validator against bundles; CI runs it only on this repository's docs/." }]
}
