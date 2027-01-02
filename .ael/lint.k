import ael
import ael.impl
import ael.ref
import ext

_LINT_TESTS = "packages/lint/src/check.test.ts"
_test = lambda name: str, purpose: str -> impl.Symbol {
    impl.symbol(name, _LINT_TESTS, purpose)
}
_table = lambda purpose: str -> impl.File {
    impl.file(_LINT_TESTS, purpose)
}

ael.Component("lint") {
    title = "Lint command"
    runtime = "bun_workspace_package"
    statement = "Checks a wiki bundle without writing and reports diagnostics in plain, JSON, or GitHub annotation format."
    implements = [ref.interface("command_line"), ref.interface("lint_diagnostics")]
    consumes = [ref.interface("okf_bundle")]
    satisfies = [ref.requirement("check_bundle")]
    preserves = [ref.invariant("lint_is_read_only")]
    uses = [
        ael.Use(ref.component("core")) {
            purpose = "Reads the bundle, parses pages, validates values, and reports failures."
            parts = [ref.component("core").operation("read_markdown"), ref.component("core").operation("report_failure")]
        }
        ael.Use(ref.component("gunshi")) { purpose = "Defines the lint command and its arguments." }
    ]
    forbids = [
        ael.Forbid(ref.component("cli")) { per = [ref.decision("cli_composes_commands")] }
        ael.Forbid(ref.component("build")) { per = [ref.decision("commands_share_only_core")] }
        ael.Forbid(ref.component("init")) { per = [ref.decision("commands_share_only_core")] }
    ]
}

ael.Invariant("lint_is_read_only") {
    title = "Lint is read-only"
    category = "safety"
    statement = "Checking a bundle never creates, changes, or deletes a file in the bundle or anywhere else."
    scope = [ref.component("lint")]
}

_rules = [
    ext.LintRule("frontmatter-invalid") {
        title = "Invalid frontmatter"
        statement = "Lint reports an error for a Markdown file whose frontmatter is not valid YAML or repeats a key."
        verifier = _test("frontmatter::frontmatter_invalid", "Checks a page with a colon in an unquoted value and asserts the only code is frontmatter-invalid.")
    }
    ext.LintRule("reserved-file-invalid") {
        title = "Invalid reserved file"
        statement = "Lint reports an error when log.md or a nested index.md has frontmatter, or a log.md heading is not a date."
        verifier = _test("frontmatter::log_md_frontmatter_reserved_file_invalid", "Checks a log.md with frontmatter and asserts the only code is reserved-file-invalid.")
    }
    ext.LintRule("output-collision") {
        title = "Output path collision"
        statement = "Lint reports an error when two files would be written to one output path or to a path klevar reserves."
        verifier = _test("frontmatter::404_md_output_collision", "Checks a bundle with a 404.md page and asserts the only code is output-collision.")
    }
    ext.LintRule("mermaid-invalid") {
        title = "Unparsable mermaid block"
        statement = "Lint reports an error for a mermaid code block on a page that cannot be parsed as a diagram."
        verifier = _test("mermaid::mermaid_mermaid_invalid", "Checks a page with a broken mermaid block and asserts the only finding is mermaid-invalid as an error.")
    }
    ext.LintRule("math-invalid") {
        title = "Unparsable math"
        statement = "Lint reports an error for inline or display math on a page that cannot be converted to MathML."
        verifier = _test("math_invalid", "Checks a page with broken inline TeX and asserts the only finding is math-invalid as an error.")
        also = [_test("display_math_error_math_invalid", "Checks display math that cannot be converted and asserts the only finding is math-invalid as an error.")]
    }
    ext.LintRule("component-unrendered") {
        title = "Unrendered MDC component"
        statement = "Lint reports an error for each MDC component in a page body, because klevar does not render components."
        verifier = _test("mdc::component_unrendered", "Checks a page with inline and block components and asserts component-unrendered names each one.")
    }
    ext.LintRule("okf-version-missing") {
        title = "Missing OKF version"
        statement = "Lint warns when the index.md at the bundle root declares no okf_version in its frontmatter."
        verifier = _test("frontmatter::index_md_okf_version_okf_version_missing", "Checks a bundle whose root index.md has no okf_version and asserts the only finding is okf-version-missing as a warning.")
    }
    ext.LintRule("okf-version-unquoted") {
        title = "Unquoted OKF version"
        statement = "Lint warns when the okf_version of the root index.md is not a string, as an unquoted number is."
        verifier = _test("okf_version_okf_version_missing_okf_version_unquoted", "Checks an unquoted okf_version and asserts the only finding is okf-version-unquoted as a warning, in place of okf-version-missing.")
    }
    ext.LintRule("not-a-concept") {
        title = "Markdown without type"
        statement = "Lint warns for a Markdown file with no type that is neither a reserved file, AGENTS.md, nor under raw/."
        verifier = _test("frontmatter::type_markdown_not_a_concept", "Checks a Markdown file whose frontmatter has no type and asserts the only finding is not-a-concept as a warning.")
    }
    ext.LintRule("type-unlike-directory") {
        title = "Type unlike its directory"
        statement = "Lint warns for a page whose type differs from the one that most pages in its directory share."
        description = "The rule applies to directories of at least three pages in which at least 80 percent share one type."
        verifier = _test("type_type_unlike_directory", "Checks a directory where one page has another type than the rest and asserts type-unlike-directory as a warning.")
    }
    ext.LintRule("status-unknown") {
        title = "Unknown status"
        statement = "Lint warns when the status of a page is not one of draft, stable, or deprecated."
        verifier = _table("The table test of spec-defined values has a row with status: archived that expects status-unknown as a warning.")
    }
    ext.LintRule("superseded-by-unused") {
        title = "Unused superseded_by"
        statement = "Lint warns when a page sets superseded_by although its status is not deprecated."
        verifier = _table("The table test of spec-defined values has a row with superseded_by on a page that is not deprecated and expects superseded-by-unused.")
    }
    ext.LintRule("link-target-deprecated") {
        title = "Link to deprecated page"
        statement = "Lint warns when a page links to a deprecated page and names the successor when one is recorded."
        verifier = _test("deprecated", "Links to a deprecated page with superseded_by and asserts the warning message names the successor.")
    }
    ext.LintRule("stale") {
        title = "Stale page"
        statement = "Lint warns when the stale_after time of a page has been reached or passed."
        verifier = _test("stale_after_page_warning_stale", "Checks a page whose stale_after is a past date and asserts the only finding is stale as a warning.")
        also = [_table("The table test of stale_after expects stale when the time equals now and nothing one second before it.")]
    }
    ext.LintRule("synonyms-malformed") {
        title = "Malformed synonyms"
        statement = "Lint warns when x-klevar-synonyms on a page is not a list of strings."
        verifier = _table("The table test of synonyms checks a string, a mixed list, and a mapping and expects synonyms-malformed for each.")
    }
    ext.LintRule("name-duplicate") {
        title = "Duplicate name"
        statement = "Lint warns on every concept page, unless deprecated, that shares a normalized title or synonym with another such page."
        verifier = _test("2_title_name_duplicate", "Gives two pages the same name as title and synonym and asserts name-duplicate on both pages.")
    }
    ext.LintRule("timestamp-invalid") {
        title = "Invalid timestamp"
        statement = "Lint warns when a timestamp field is neither a date nor a date-time that carries an offset."
        verifier = _table("The table test of spec-defined values has rows for stale_after, generated.at, verified at, last_modified, and usage_window that expect timestamp-invalid.")
    }
    ext.LintRule("actor-invalid") {
        title = "Invalid actor"
        statement = "Lint warns when an actor field is neither <producer>/<version> nor <scheme>:<id>."
        verifier = _table("The table test of spec-defined values has rows for generated.by, verified by, and a source author that expect actor-invalid.")
    }
    ext.LintRule("required-key-missing") {
        title = "Missing required key"
        statement = "Lint warns when generated, verified, usage_window, or an Attested Computation lacks a key that OKF requires."
        verifier = _test("attested_computation_runtime_parameters_name_type", "Checks an Attested Computation without runtime and parameter keys and asserts required-key-missing names each missing key.")
    }
    ext.LintRule("source-resource-missing") {
        title = "Source without resource"
        statement = "Lint warns for each entry of sources that has no resource written as a string."
        verifier = _test("resource_source_source_resource_missing", "Checks a source without a resource and asserts source-resource-missing.")
    }
    ext.LintRule("source-id-duplicate") {
        title = "Duplicate source id"
        statement = "Lint warns when two entries of sources on one page share an id."
        verifier = _test("id_source_2_source_id_duplicate", "Gives two sources the id s and asserts the only finding is source-id-duplicate as a warning.")
    }
    ext.LintRule("source-unused") {
        title = "Uncited source"
        statement = "Lint warns for each source with an id that no footnote reference on the page cites."
        verifier = _test("source_id_source_unused", "Checks a page with a source no footnote references and asserts source-unused as a warning that names its id.")
    }
    ext.LintRule("source-not-permalink") {
        title = "Source not a permalink"
        statement = "Lint warns when a GitHub blob or tree URL of a source points to a ref other than a commit SHA."
        verifier = _test("sources::github_source_source_not_permalink", "Checks a GitHub source that points to a branch and asserts the only finding is source-not-permalink as a warning.")
    }
    ext.LintRule("footnote-undefined") {
        title = "Undefined footnote"
        statement = "Lint warns for each footnote reference outside code that has no definition on the page."
        verifier = _test("footnote_undefined", "Checks a page with a footnote reference and no definition and asserts footnote-undefined.")
    }
    ext.LintRule("footnote-source-unknown") {
        title = "Footnote without source"
        statement = "Lint warns for each footnote definition whose label matches no id in the sources of the page."
        verifier = _test("source_footnote_source_unknown", "Checks a footnote whose label matches no source and asserts footnote-source-unknown.")
    }
    ext.LintRule("link-target-missing") {
        title = "Missing link target"
        statement = "Lint warns for a link or image whose target is badly percent-encoded or is a missing file other than Markdown."
        verifier = _test("markdown_link_target_missing", "Links to a non-Markdown file that does not exist and asserts the only code is link-target-missing.")
        also = [_test("image_warning_link_target_missing", "Embeds an image that does not exist and asserts the only finding is link-target-missing as a warning.")]
    }
    ext.LintRule("path-field-unresolved") {
        title = "Unresolved path field"
        statement = "Lint warns when a frontmatter path field is neither a URL nor a file that exists in the bundle."
        verifier = _test("url_resource_path_field_unresolved", "Sets a page resource and a source resource that resolve to no bundle file and asserts two path-field-unresolved warnings with their messages.")
    }
    ext.LintRule("code-language-unknown") {
        title = "Unknown code language"
        statement = "Lint warns for a fenced code block whose language build cannot highlight, and names that language."
        verifier = _test("build_code_language_unknown", "Checks a fence with a language Shiki lacks and asserts code-language-unknown names it.")
    }
]

_rule_binds = [impl.Bind(ref.requirement(rule.id)) {
    verified_by = [rule.verifier] + rule.also
} for rule in _rules]

ext.LintCatalog("lint_diagnostics") {
    title = "Lint diagnostics"
    statement = "Each lint finding carries a code of the form klevar(<rule>), a severity, a message, and the file it concerns."
    description = "The default format prints `<file>: <severity> <code>: <message>`. The json format prints diagnostics, number_of_files and number_of_rules. The github format prints workflow commands and is the default under GitHub Actions."
    declared = [rule.diagnostic for rule in _rules]
}

ael.Operation(ref.component("lint"), "check") {
    title = "Check a bundle"
    statement = "Reads every file of a bundle and returns the diagnostics of all rules, sorted by file name."
    calls = [ref.component("core").operation("read_markdown")]
    effects = { has = ["io"] }
    pre = ["The bundle path names a directory."]
    post = ["Each diagnostic carries the severity that RULES assigns to its code."]
    errors = {
        "dir-not-found" = "The bundle path is not a directory. Nothing is checked and the failure names the path."
    }
    satisfies = [ref.requirement("check_bundle")] + [ref.requirement(rule.id) for rule in _rules]
    preserves = [ref.invariant("lint_is_read_only")]
}

ael.Operation(ref.component("lint"), "run_lint") {
    title = "Run the lint command"
    statement = "Checks the bundle directory, prints the diagnostics in the chosen format, and sets the exit code."
    interface = ref.interface("command_line")
    calls = [ref.component("lint").operation("check"), ref.component("core").operation("report_failure")]
    effects = { has = ["io"] }
    post = [
        "The exit code is 1 when a diagnostic is an error, or when --deny-warnings is set and a diagnostic is a warning."
        "The format is json under --json, else --format, else github when GITHUB_ACTIONS is true, else default."
    ]
    errors = {
        "dir-not-found" = "Exit code 2. The json format prints the failure as an error object on stdout; other formats print it on stderr."
    }
    satisfies = [ref.requirement("check_bundle")]
}

ael.Decision("errors_only_for_nonconformance") {
    title = "Errors only for nonconformance"
    statement = "A diagnostic is an error only when the bundle breaks OKF section 11.1 or klevar cannot render or write it."
    rationale = "The severities were set when lint and build were brought in line with OKF v0.3 conformance; every other finding stays a warning."
    motivated_by = [ref.constraint("okf_v0_3")]
    governs = [ref.interface("lint_diagnostics"), ref.component("lint").operation("check")]
}

ael.Decision("any_unknown_tag_is_a_component") {
    title = "Unknown tags are components"
    statement = "Lint reports every syntax tree tag outside the set MD4x emits for standard syntax as a component named :<tag>."
    description = "A template tag is allowed only directly inside a component, where MD4x emits it for slots."
    rationale = "MD4x marks no node as a component and its tree cannot tell : from ::, and a written ::template builds an invisible template element."
    governs = [ref.requirement("component_unrendered"), ref.component("lint").operation("check")]
}

ael.Decision("deprecated_pages_claim_no_names") {
    title = "Deprecated pages claim no names"
    statement = "The duplicate name check ignores the titles and synonyms of deprecated pages."
    rationale = "OKF section 5.4 keeps a short deprecated concept at the old path of a moved page, and that concept may still have the title of its replacement."
    motivated_by = [ref.constraint("okf_v0_3")]
    governs = [ref.requirement("name_duplicate")]
}

ael.Decision("only_lint_judges_staleness") {
    title = "Only lint judges staleness"
    statement = "Only lint decides whether stale_after is valid and has passed, while the site prints the value without judging it."
    description = "The site shortens a date-time for display and keeps the written value in the datetime attribute."
    rationale = "Lint already tells the maintainer, and the printed date tells the reader."
    rejected_alternatives = {
        reverification_notice = "A notice on the page asking for re-verification repeats what lint tells the maintainer and what the date tells the reader."
    }
    governs = [ref.requirement("stale"), ref.component("build").operation("render_site")]
}

impl.Bind(ref.component("lint")) { owns = [impl.glob("packages/lint/**")] }

impl.Bind(ref.interface("lint_diagnostics")) {
    code = [
        impl.symbol("RULES", "packages/lint/src/check.ts", purpose = "Maps every diagnostic code to its severity; ext.RULES mirrors it.")
        impl.symbol("Diagnostic", "packages/lint/src/check.ts", purpose = "Shape of one finding: message, code, severity, and filename.")
    ]
}

impl.Bind(ref.component("lint").operation("check")) {
    code = [impl.symbol("check", "packages/lint/src/check.ts", purpose = "Entry point that reads the bundle and runs every rule.")]
    verified_by = [_test("dir_not_found", "Checks a directory that does not exist and asserts the result is a dir-not-found failure.")]
}

impl.Bind(ref.component("lint").operation("run_lint")) {
    code = [impl.symbol("lint", "packages/lint/src/command.ts", purpose = "Command definition whose run handler picks the format and sets the exit code.")]
    verified_by = [
        impl.symbol("lint::error_bundle_lint_default_format_diagnostic_stdout_stderr_exit_1", "apps/cli/src/main.test.ts", purpose = "Runs lint on a bundle with an error and asserts the default-format line on stdout, the count on stderr, and exit code 1.")
        impl.symbol("lint::warning_bundle_lint_exit_0_deny_warnings_exit_1", "apps/cli/src/main.test.ts", purpose = "Runs lint on a bundle with only a warning and asserts exit code 0, and 1 under --deny-warnings.")
        impl.symbol("lint::lint_json_diagnostics_number_of_files_number_of_rules_json_stdout", "apps/cli/src/main.test.ts", purpose = "Runs lint --json and asserts the parsed stdout holds diagnostics, number_of_files, and number_of_rules.")
        impl.symbol("lint::github_actions_true_lint_github_format_workflow_command", "apps/cli/src/main.test.ts", purpose = "Runs lint with GITHUB_ACTIONS=true and asserts stdout is a workflow command.")
        impl.symbol("lint::bundle_directory_lint_json_dir_not_found_error_object_stdout_exit_2", "apps/cli/src/main.test.ts", purpose = "Runs lint --json on a missing directory and asserts the error object on stdout and exit code 2.")
    ]
    unverified = [impl.Gap { reason = "No test sets KLEVAR_FORMAT, KLEVAR_JSON, or KLEVAR_DENY_WARNINGS, or passes --format together with --json." }]
}

impl.Bind(ref.invariant("lint_is_read_only")) {
    verified_by = [impl.symbol("lint::error_warning_bundle_lint_bundle_byte", "apps/cli/src/main.test.ts", purpose = "Runs lint on a bundle with an error and a warning and asserts every file under the working directory is byte-identical afterwards.")]
}

impl.Bind(ref.requirement("check_bundle")) {
    verified_by = [impl.symbol("lint::error_bundle_lint_default_format_diagnostic_stdout_stderr_exit_1", "apps/cli/src/main.test.ts", purpose = "Runs lint on a bundle with an error and asserts the printed diagnostic, the count, and exit code 1.")]
}
