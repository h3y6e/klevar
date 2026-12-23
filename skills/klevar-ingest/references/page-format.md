# Page Format

The wiki is an [OKF v0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/SPEC.md) bundle; this file adds klevar's conventions.

## Layout

```text
AGENTS.md             # project instructions, with the wiki schema as a section
docs/                 # the bundle
  index.md            # okf_version "0.3" in frontmatter, then one line per page or directory
  raw/                # handed-over material only
  <types>/            # the pages of one type, named after it: tools/ for Tool
    index.md          # the directory's index, without frontmatter
    <concept>.md      # one concept per file
```

- A page goes in the directory of its type. A new type gets its own directory, with an `index.md`, and a line in the wiki section of `AGENTS.md`.
- Add another line to that section only for a mistake that keeps recurring, and delete a line that has stopped preventing anything. Never list the sources or restate what the pages already show.
- A concept earns a file when it is referred to from more than one place or asked about more than once.
- Links are relative Markdown links. A link to a page not yet written is legal and is not by itself a reason to write it.
- Write the body in CommonMark with GFM tables and footnotes; depend on no other extension (OKF §4.2). A `mermaid` code block is an ordinary fenced block.
- Wrap an identifier such as `:target-current` in backticks: before a line end, space, punctuation, or `]`, klevar reads it as a component and drops it, and `klevar lint` reports `component-unrendered`.

## Frontmatter

```yaml
---
type: Concept # required; one of the types in AGENTS.md
title: "Report bucket"
description: "One line, used by the index"
resource: https://example.com/bucket # the thing the page describes, if it has a URI
tags: [billing] # never restate type
x-klevar-synonyms: ["usage export"] # other names for this concept; see Names
generated: { by: <agent>/<model-id>, at: 2026-06-20T22:53:05Z } # yours, e.g. claude-code/<model-id>; UTC time of the last change to the content
sources:
  - id: policy-doc
    resource: https://github.com/acme/handbook/blob/<commit-sha>/policy.md
    title: "Policy"
    x-klevar-accessed: 2026-06-20
---
```

- `human:<id>` names a person (OKF §7), never `team:`: in `generated.by` for content a person wrote, in `verified` for content a person confirmed. Content you wrote stays yours in `generated.by` after a person confirms it.
- `verified: { by: "human:<id>", at: <UTC date-time> }` names a person only when that person actually checked the page. Being asked to write it, or approving the pull request unread, is not a check.
- A GitHub `resource` is a permalink with a commit SHA, never a branch or tag.
- `x-klevar-accessed` is the UTC date you read the source; `last_modified` is when the source itself changed.
- A source with no URI describes itself in words, with a space so tools do not take it for a path, as its `resource` (`"Weekly sync notes (2026-06-20)"`).

## Citations

Attach a source to a claim with a footnote labelled by its `sources[].id`, and define the footnote at the end of the page:

```markdown
This table is sharded daily.[^policy-doc]

[^policy-doc]: [Policy](https://github.com/acme/handbook/blob/<commit-sha>/policy.md)
```

Footnote what a source states, never what it implies. Infer only where the page's question needs it, and mark it in the sentence ("so X is likely"), not with an appended label.

## Names

- List a name in `x-klevar-synonyms` when a source or a question calls the concept something other than its `title`: an abbreviation, a former name, the name in another language. Omit the key when there is none; never invent a name.
- A term used in a narrower sense than usual gets its own page, whose `description` defines it.
- One name belongs to one page. When `klevar lint` reports `name-duplicate`, merge the pages, or make each `title` say what sets it apart.

## Lifecycle

- `stale_after` is the date the page must be checked again. Set it only when the source gives one (an end of support, a scheduled revision); never invent one.
- To retire or move a page, keep the file with `status: deprecated`, set `superseded_by` to the path of its replacement if it has one, remove `stale_after`, and point the links and index lines that led to it at the replacement, or remove them when there is none.

## Rewrite Safety

- Never copy a moving value (a count, a version, a date that changes). Describe the shape; quote an exact value only when a named consumer depends on it. Name a credential's key, never its value.
