"""klevar-specific AEL vocabulary: lint diagnostics and the catalogue that keeps them tied to tests."""
import ael
import ael.impl

RULES: {str: str} = {
    "frontmatter-invalid" = "error"
    "reserved-file-invalid" = "error"
    "output-collision" = "error"
    "mermaid-invalid" = "error"
    "math-invalid" = "error"
    "component-unrendered" = "error"
    "okf-version-missing" = "warning"
    "okf-version-unquoted" = "warning"
    "not-a-concept" = "warning"
    "type-unlike-directory" = "warning"
    "status-unknown" = "warning"
    "superseded-by-unused" = "warning"
    "link-target-deprecated" = "warning"
    "stale" = "warning"
    "synonyms-malformed" = "warning"
    "name-duplicate" = "warning"
    "timestamp-invalid" = "warning"
    "actor-invalid" = "warning"
    "required-key-missing" = "warning"
    "source-resource-missing" = "warning"
    "source-id-duplicate" = "warning"
    "source-unused" = "warning"
    "source-not-permalink" = "warning"
    "footnote-undefined" = "warning"
    "footnote-source-unknown" = "warning"
    "link-target-missing" = "warning"
    "path-field-unresolved" = "warning"
    "code-language-unknown" = "warning"
}

schema LintRule[code: str](ael.Requirement):
    """One diagnostic of klevar lint: the condition under which check() reports klevar(<code>)."""
    id = code.replace("-", "_")
    subtype: str = "lint_rule"
    # Diagnostic code as RULES in packages/lint/src/check.ts spells it.
    diagnostic: str = code
    # Severity RULES assigns to the code.
    severity: "error" | "warning" = RULES[code]
    # Test that asserts check() reports this code; lint.k turns it into the rule's verified_by.
    verifier: impl.Symbol | impl.File
    # Further tests of the same file that cover cases the verifier does not; lint.k appends them to verified_by.
    also: [impl.Symbol | impl.File] = []
    _files: [str] = [t.path if t.kind == "file" else t.file for t in [verifier] + also]

    check:
        code in RULES, "a LintRule must name a diagnostic code of RULES in packages/lint/src/check.ts"
        all file in _files { file == "packages/lint/src/check.test.ts" }, "a LintRule verifier must be a test in packages/lint/src/check.test.ts"

schema LintCatalog[slug: str](ael.Interface):
    """The set of diagnostics klevar lint can report, as callers see them in its output."""
    id = slug
    subtype: str = "lint_catalog"
    mechanism = "format"
    # Diagnostic codes of the LintRule entities the spec declares.
    declared: [str]

    check:
        all code in RULES { code in declared }, "every diagnostic code of RULES must be declared as a LintRule with a test verifier"
        len(declared) == len(RULES), "each diagnostic code of RULES must be declared exactly once"
