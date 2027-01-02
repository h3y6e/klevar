import ael
import ael.impl
import ael.ref

_BUILD_TESTS = "packages/build/src/site.test.ts"

ael.Component("build") {
    title = "Build command"
    runtime = "bun_workspace_package"
    statement = "Converts a wiki bundle into a static site and serves a live-reloading preview from memory."
    implements = [ref.interface("command_line"), ref.interface("static_site")]
    consumes = [ref.interface("okf_bundle")]
    satisfies = [ref.requirement("publish_static_site"), ref.requirement("preview_site")]
    preserves = [
        ref.invariant("build_replaces_only_its_own_output")
        ref.invariant("output_paths_are_unique")
        ref.invariant("preview_is_local_only")
    ]
    uses = [
        ael.Use(ref.component("core")) {
            purpose = "Reads the bundle, renders Markdown, and reports failures."
            parts = [ref.component("core").operation("read_markdown"), ref.component("core").operation("report_failure")]
        }
        ael.Use(ref.component("gunshi")) { purpose = "Defines the build command and its arguments." }
        ael.Use(ref.component("shiki")) { purpose = "Highlights code blocks for the light and dark themes." }
        ael.Use(ref.component("temml")) { purpose = "Embeds the math font and stylesheet." }
        ael.Use(ref.component("pele")) { purpose = "Embeds the script that mounts mermaid diagrams." }
        ael.Use(ref.component("kiso_css")) { purpose = "Embeds the base stylesheet." }
        ael.Use(ref.component("phosphor_icons")) { purpose = "Embeds the alert and sidebar icons." }
    ]
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("cli_composes_commands")] }
        ael.Forbid(ref.component("init")) { per = [ref.decision("commands_share_only_core")] }
        ael.Forbid(ref.component("lint")) { per = [ref.decision("commands_share_only_core")] }
    ]
}

ael.Invariant("build_replaces_only_its_own_output") {
    title = "Build replaces only its output"
    category = "safety"
    statement = "The build command deletes an existing output directory only when it holds the .klevar marker and does not overlap the bundle."
    description = "The overlap guard compares the physical paths of the two directories, so it also refuses when a symlink places one inside the other. A path that does not exist yet is resolved from its nearest existing ancestor."
    scope = [ref.component("build")]
}

ael.Invariant("output_paths_are_unique") {
    title = "Output paths are unique"
    category = "consistency"
    statement = "Rendering fails when two files map to one output path or a file maps to a path klevar reserves."
    scope = [ref.component("build")]
}

ael.Invariant("preview_is_local_only") {
    title = "Preview is local only"
    category = "security"
    statement = "The preview server listens on 127.0.0.1 and answers only requests whose Host header names that address or localhost."
    scope = [ref.component("build")]
}

ael.Operation(ref.component("build"), "render_site") {
    title = "Render the site"
    statement = "Renders every page of a bundle to HTML in memory and adds copied files, tag pages, the 404 page, and assets."
    calls = [ref.component("core").operation("read_markdown")]
    effects = { has = ["io"] }
    errors = {
        "frontmatter-invalid" = "A Markdown file has invalid frontmatter. Nothing is rendered and the fix points to klevar lint."
        "output-collision" = "Two files map to one output path or to a reserved one. Nothing is rendered and the fix names the file to rename."
    }
    post = [
        "A Markdown link whose scheme is not http, https, or mailto comes out as its text without a link; raw HTML in a page is emitted as written."
        "Markdown without a type and log.md are copied unchanged, and AGENTS.md without a type is left out."
    ]
    satisfies = [ref.requirement("publish_static_site")]
    preserves = [ref.invariant("output_paths_are_unique")]
}

ael.Operation(ref.component("build"), "write_site") {
    title = "Write the site"
    statement = "Removes the output directory, writes the .klevar marker, and writes every rendered file below it."
    effects = { has = ["io"] }
    pre = ["The caller has established that the output directory is missing or carries the .klevar marker, and does not overlap the bundle."]
    satisfies = [ref.requirement("publish_static_site")]
}

ael.Operation(ref.component("build"), "preview") {
    title = "Serve a preview"
    statement = "Serves the rendered site from memory, rebuilds it when the bundle changes, and tells open pages to reload."
    calls = [ref.component("build").operation("render_site"), ref.component("core").operation("report_failure")]
    effects = { has = ["io", "blocking"] }
    post = [
        "A rebuild that fails prints the failure and keeps serving the last site that rendered."
        "A change made after the initial render starts is rebuilt, even when it lands the instant the address is printed."
    ]
    satisfies = [ref.requirement("preview_site")]
    preserves = [ref.invariant("preview_is_local_only")]
}

ael.Operation(ref.component("build"), "run_build") {
    title = "Run the build command"
    statement = "Guards the output directory, renders the bundle, and writes the site, lists it under --dry-run, or previews it under --serve."
    interface = ref.interface("command_line")
    calls = [
        ref.component("build").operation("render_site")
        ref.component("build").operation("write_site")
        ref.component("build").operation("preview")
        ref.component("core").operation("report_failure")
    ]
    effects = { has = ["io"] }
    errors = {
        "dir-not-found" = "The bundle path is not a directory. Exit code 2."
        "out-overlaps-dir" = "The output directory and the bundle are the same directory or one contains the other, also through a symlink. Exit code 2 and nothing is deleted."
        "out-not-klevar" = "The output directory exists without the .klevar marker. Exit code 1 and nothing is deleted."
        render = "render_site failed. Exit code 1 and the output directory is left as it was."
    }
    satisfies = [ref.requirement("publish_static_site"), ref.requirement("preview_site")]
    preserves = [ref.invariant("build_replaces_only_its_own_output")]
}

ael.Decision("preview_compares_bundle_state") {
    title = "Preview compares bundle state"
    statement = "The preview finds changes by comparing the inode, size and change time of the bundle files with their state before the last render."
    rationale = "A state taken before the render misses no change, whenever the change lands."
    rejected_alternatives = {
        fs_watch = "On macOS fs.watch in Bun returns before its event stream starts and gives no signal when it has, so a change made in between is lost."
    }
    governs = [ref.component("build").operation("preview")]
}

ael.Decision("tag_file_names_are_escaped") {
    title = "Escaped tag file names"
    statement = "Tag page file names escape ~ and / in the tag as ~0 and ~1, as JSON Pointer does."
    description = "tagPaths also escapes a backslash as ~2."
    rationale = "Percent-encoding the names would need double encoding in links."
    rejected_alternatives = {
        nested_directories = "Nesting a tag a/b as directories lets a tag named .. leave the tag directory."
    }
    governs = [ref.component("build").operation("render_site")]
}

ael.Decision("pages_are_always_japanese") {
    title = "Pages are always lang ja"
    statement = "Every page of the site declares lang ja, whatever the language of the wiki."
    rationale = "The site UI is Japanese, and a per-wiki lang left the UI mislabeled."
    governs = [ref.component("build").operation("render_site")]
}

ael.Decision("backlinks_follow_the_bundle_graph") {
    title = "Backlinks follow the bundle graph"
    statement = "Backlinks count frontmatter path fields as well as body links and leave out index pages."
    rationale = "OKF section 6.4 defines the bundle graph over both, and index pages list every page."
    motivated_by = [ref.constraint("okf_v0_3")]
    governs = [ref.component("build").operation("render_site")]
}

ael.Decision("status_shown_as_a_pill") {
    title = "Status shown as a pill"
    statement = "A page shows its status as a pill next to the type only when the status is not stable."
    description = "The markup keeps the raw status value."
    rationale = "Trust and freshness badges beside type and status were tiring to read, as every page mixed four kinds of information."
    rejected_alternatives = {
        state_badges = "Trust and freshness badges beside type and status were tiring to read, as every page mixed four kinds of information."
    }
    governs = [ref.component("build").operation("render_site")]
}

ael.Decision("site_strings_use_okf_terms") {
    title = "Site strings use OKF terms"
    statement = "The trust and lifecycle strings the site prints are English in the terms of OKF, such as Generated by."
    rationale = "They match the existing Generated by string."
    rejected_alternatives = {
        japanese_labels = "Translating OKF terms adds no value and reads unnaturally."
    }
    governs = [ref.component("build").operation("render_site")]
}

ael.Decision("backrefs_come_from_rendered_nodes") {
    title = "Backrefs from rendered nodes"
    statement = "Footnote backlinks are collected from the citations in the nodes being rendered, not from MD4x's reference count."
    rationale = "The links stay right once MD4x is fixed."
    rejected_alternatives = {
        renumbered_citation_ids = "The links only need to match the ids MD4x gives, and pages without tables keep theirs."
    }
    governs = [ref.component("build").operation("render_site")]
}

impl.Bind(ref.component("build")) { owns = [impl.glob("packages/build/**")] }

impl.Bind(ref.interface("static_site")) {
    code = [
        impl.symbol("Site", "packages/build/src/site.ts", purpose = "The rendered site: output path to text or bytes.")
        impl.symbol("MARKER", "packages/build/src/site.ts", purpose = "Name of the marker file that records klevar created the directory.")
    ]
}

impl.Bind(ref.component("build").operation("render_site")) {
    code = [
        impl.symbol("renderSite", "packages/build/src/site.ts", purpose = "Entry point that renders the whole bundle in memory.")
        impl.symbol("tagPaths", "packages/build/src/site.ts", purpose = "Escapes tags into the file names of their pages.")
        impl.symbol("backlinks", "packages/build/src/site.ts", purpose = "Lists the concept pages that link to the page.")
        impl.symbol("statusPill", "packages/build/src/site.ts", purpose = "Shows a status other than stable.")
        impl.symbol("closing", "packages/build/src/site.ts", purpose = "Prints the Generated by, Verified by, and Stale after lines.")
        impl.symbol("footnotes", "packages/build/src/site.ts", purpose = "Lists cited sources under their footnote numbers with backlinks collected from the rendered nodes.")
    ]
    verified_by = [
        impl.symbol("http_https_mailto", _BUILD_TESTS, purpose = "Renders a javascript: link and a mailto: link and asserts the page has no javascript:, keeps the first link's text outside any link, and keeps the mailto link.")
        impl.symbol("okf::type_markdown_log_md", _BUILD_TESTS, purpose = "Renders Markdown without type and log.md and asserts they are copied unchanged and not converted.")
        impl.symbol("stale_after_generated_by_stale_after", _BUILD_TESTS, purpose = "Renders a page with stale_after and asserts the Generated by and Stale after lines appear in that order.")
        impl.symbol("concept_title", _BUILD_TESTS, purpose = "Renders linked pages and asserts backlinks list concepts by title and omit indexes and the page itself.")
    ]
}

impl.Bind(ref.component("build").operation("write_site")) {
    code = [impl.symbol("writeSite", "packages/build/src/site.ts", purpose = "Removes the output directory and writes the marker and the files.")]
    verified_by = [impl.symbol("build::marker_out_build_file_marker_index_html_exit_0", "apps/cli/src/main.test.ts", purpose = "Runs build over a marked output directory and asserts the old file is gone and the marker and index.html are written.")]
}

impl.Bind(ref.component("build").operation("preview")) {
    code = [impl.symbol("preview", "packages/build/src/serve.ts", purpose = "Records the state of the bundle, renders it, starts the server, and rebuilds whenever the state differs from the one last rendered.")]
    verified_by = [
        impl.symbol("preview::build_serve_server_page_path_404_disk", "apps/cli/src/main.test.ts", purpose = "Starts the server and asserts a page answers 200 with the reload script, a missing path answers 404, and nothing is written to disk.")
        impl.symbol("preview::build_serve_bundle_file_page_reload", "apps/cli/src/main.test.ts", purpose = "Changes a bundle file while the server runs and asserts an open event stream receives reload and the page has the new content.")
        impl.symbol("preview::build_serve_frontmatter_frontmatter_invalid_stderr_last_site", "apps/cli/src/main.test.ts", purpose = "Breaks the frontmatter while the server runs and asserts the failure is printed and the last rendered page is still served.")
    ]
    unverified = [impl.Gap { reason = "No test requests a directory without its trailing slash, a badly percent-encoded path, or a file other than a page, so the 302 and 400 answers and the content types are untested." }]
}

impl.Bind(ref.component("build").operation("run_build")) {
    code = [impl.symbol("build", "packages/build/src/command.ts", purpose = "Command definition whose run handler guards the output directory before anything is deleted.")]
    verified_by = [
        impl.symbol("build::marker_out_build_file_marker_index_html_exit_0", "apps/cli/src/main.test.ts", purpose = "Runs build over a marked output directory and asserts exit code 0 and the written site.")
        impl.symbol("build::build_dry_run_path_stdout", "apps/cli/src/main.test.ts", purpose = "Runs build --dry-run over a marked output directory and asserts the Would replace line, the listed paths, and an unchanged disk.")
        impl.symbol("build::bundle_directory_build_dir_not_found_fix_stderr_exit_2", "apps/cli/src/main.test.ts", purpose = "Runs build on a missing directory and asserts dir-not-found on stderr and exit code 2.")
        impl.symbol("build::out_bundle_build_out_overlaps_dir_exit_2", "apps/cli/src/main.test.ts", purpose = "Runs build with the output inside the bundle and with the bundle inside the output and asserts exit code 2 and an unchanged disk.")
        impl.symbol("build::marker_out_build_out_not_klevar_fix_stderr_exit_1_out", "apps/cli/src/main.test.ts", purpose = "Runs build over a directory without the marker and asserts out-not-klevar, its fix line, exit code 1, and an unchanged directory.")
        impl.symbol("build::frontmatter_page_build_frontmatter_invalid_exit_1_out", "apps/cli/src/main.test.ts", purpose = "Runs build on a bundle with invalid frontmatter and asserts exit code 1 and an unchanged output directory.")
        impl.symbol("preview::frontmatter_page_build_serve_server_frontmatter_invalid_exit_1", "apps/cli/src/main.test.ts", purpose = "Runs build --serve on a bundle with invalid frontmatter and asserts exit code 1 and that no server starts.")
    ]
    unverified = [impl.Gap { reason = "No test sets KLEVAR_OUT, KLEVAR_DRY_RUN, KLEVAR_SERVE, or KLEVAR_PORT, and none asserts the Wrote line on stderr." }]
}

impl.Bind(ref.requirement("publish_static_site")) {
    verified_by = [
        impl.symbol("index_md_index_html_html", _BUILD_TESTS, purpose = "Renders a bundle and asserts index.md becomes index.html and other pages keep their path with .html.")
        impl.symbol("build::marker_out_build_file_marker_index_html_exit_0", "apps/cli/src/main.test.ts", purpose = "Runs the build command and asserts index.html exists in the output directory on disk.")
    ]
}

impl.Bind(ref.requirement("preview_site")) {
    verified_by = [
        impl.symbol("preview::build_serve_server_page_path_404_disk", "apps/cli/src/main.test.ts", purpose = "Starts the server and asserts it serves the page from memory with nothing written to disk.")
        impl.symbol("preview::build_serve_bundle_file_page_reload", "apps/cli/src/main.test.ts", purpose = "Changes a bundle file and asserts open pages are told to reload and get the new content.")
    ]
}

impl.Bind(ref.invariant("build_replaces_only_its_own_output")) {
    verified_by = [
        impl.symbol("build::bundle_out_symlink_build_out_overlaps_dir_exit_2_bundle", "apps/cli/src/main.test.ts", purpose = "Makes the bundle a symlink into a marked output directory and asserts out-overlaps-dir, exit code 2, and that the bundle survives.")
        impl.symbol("build::out_bundle_symlink_build_out_overlaps_dir_exit_2_bundle", "apps/cli/src/main.test.ts", purpose = "Puts the output under a symlink to the bundle and asserts out-overlaps-dir, exit code 2, and an unchanged disk.")
        impl.symbol("build::out_bundle_directory_build_out_overlaps_dir_exit_2_bundle", "apps/cli/src/main.test.ts", purpose = "Uses the bundle itself, carrying the marker, as the output and asserts exit code 2 and an unchanged bundle.")
        impl.symbol("build::out_bundle_build_out_overlaps_dir_exit_2", "apps/cli/src/main.test.ts", purpose = "Nests the output in the bundle and the bundle in the output and asserts exit code 2 and an unchanged disk.")
        impl.symbol("build::marker_out_build_out_not_klevar_fix_stderr_exit_1_out", "apps/cli/src/main.test.ts", purpose = "Runs build over a directory without the marker and asserts exit code 1 and an unchanged directory.")
        impl.symbol("build::out_file_build_out_not_klevar_exit_1_file", "apps/cli/src/main.test.ts", purpose = "Runs build with an existing file as the output and asserts out-not-klevar, exit code 1, and an unchanged file.")
        impl.symbol("build::marker_out_build_file_marker_index_html_exit_0", "apps/cli/src/main.test.ts", purpose = "Runs build over a marked output directory and asserts its old file is replaced.")
    ]
    unverified = [impl.Gap { reason = "No test uses an output path that is a dangling symlink." }]
}

impl.Bind(ref.invariant("output_paths_are_unique")) {
    verified_by = [
        impl.symbol("404_404_md", _BUILD_TESTS, purpose = "Renders a bundle with a 404.md page and asserts the failure code is output-collision.")
        impl.symbol("2", _BUILD_TESTS, purpose = "Renders index.md beside index.html and asserts the failure code is output-collision.")
        impl.symbol("klevar_file_bundle_rendersite_output_collision", _BUILD_TESTS, purpose = "Renders a bundle with a file under _klevar/ and asserts the failure code is output-collision.")
    ]
}

impl.Bind(ref.invariant("preview_is_local_only")) {
    verified_by = [impl.symbol("preview::build_serve_server_127_0_0_1_localhost_host_host_403", "apps/cli/src/main.test.ts", purpose = "Starts the server and asserts 200 for the Host values 127.0.0.1 and localhost with its port and 403 for other hosts.")]
    unverified = [impl.Gap { reason = "The test connects through 127.0.0.1 only, so a server that also listens on another address would pass the suite." }]
}
