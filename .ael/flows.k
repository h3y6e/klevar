import ael
import ael.ref

ael.Flow("lint_bundle") {
    title = "Lint a bundle"
    mode = "pipeline"
    trigger = ref.component("lint").operation("run_lint")
    statement = "Reads the bundle, runs every rule over its pages, and prints the diagnostics in the chosen format."
    steps = [
        ael.Step(ref.component("lint").operation("check")) { action = "Fail with dir-not-found when the bundle is no directory; otherwise list its files." }
        ael.Step(ref.component("core").operation("read_markdown")) { action = "Parse the frontmatter and body of every Markdown file." }
        ael.Step(ref.component("lint").operation("check")) { action = "Run the per-page rules, then the rules that compare pages, and sort the diagnostics by file name." }
        ael.Step(ref.component("lint").operation("run_lint")) {
            action = "Print the diagnostics as default, json, or github output and set the exit code."
            on_error = ref.component("core").operation("report_failure")
        }
    ]
    satisfies = [ref.requirement("check_bundle")]
    preserves = [ref.invariant("lint_is_read_only")]
}

ael.Flow("build_site") {
    title = "Build a site"
    mode = "pipeline"
    trigger = ref.component("build").operation("run_build")
    statement = "Guards the output directory, renders the bundle in memory, and only then replaces the directory with the site."
    steps = [
        ael.Step(ref.component("build").operation("run_build")) {
            action = "Fail when the bundle is no directory, when it overlaps the output directory, or when that directory exists without the .klevar marker."
            on_error = ref.component("core").operation("report_failure")
        }
        ael.Step(ref.component("build").operation("render_site")) {
            action = "Render every page and collect copied files, tag pages, the 404 page, and assets."
            on_error = ref.component("core").operation("report_failure")
        }
        ael.Step(ref.component("build").operation("write_site")) { action = "Remove the output directory, write the marker, and write the files; under --dry-run list the paths instead." }
    ]
    satisfies = [ref.requirement("publish_static_site")]
    preserves = [ref.invariant("build_replaces_only_its_own_output"), ref.invariant("output_paths_are_unique")]
}

ael.Flow("preview_site") {
    title = "Preview a site"
    mode = "loop"
    trigger = ref.component("build").operation("run_build")
    statement = "Renders the bundle once, serves it from memory, and renders again each time a file of the bundle changes."
    steps = [
        ael.Step(ref.component("build").operation("render_site")) {
            action = "Render the bundle with the reload script added to every page."
            on_error = ref.component("core").operation("report_failure")
        }
        ael.Step(ref.component("build").operation("preview")) { action = "Serve the site on 127.0.0.1, watch the bundle, and after each change render again and send a reload event." }
    ]
    satisfies = [ref.requirement("preview_site")]
    preserves = [ref.invariant("preview_is_local_only")]
}

ael.Flow("init_bundle") {
    title = "Start a bundle"
    mode = "pipeline"
    trigger = ref.component("init").operation("run_init")
    statement = "Plans the changes to index.md and AGENTS.md from what exists, applies them, and prints each one."
    steps = [
        ael.Step(ref.component("init").operation("plan")) { action = "Decide create, append, or skip for index.md and AGENTS.md." }
        ael.Step(ref.component("init").operation("apply")) { action = "Write the created and appended content; under --dry-run this step is left out." }
        ael.Step(ref.component("init").operation("run_init")) { action = "Print each change as text or as JSON." }
    ]
    satisfies = [ref.requirement("scaffold_bundle")]
    preserves = [ref.invariant("init_keeps_existing_content"), ref.invariant("init_is_idempotent")]
}
