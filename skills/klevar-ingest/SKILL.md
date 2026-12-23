---
name: klevar-ingest
description: Adds a source to a klevar wiki as cited pages. Use when asked to ingest, add, or summarize a source into a wiki that the project's AGENTS.md declares as a klevar wiki.
license: MIT
---

# Ingesting a Source

The wiki is what was learned by investigating things outside the code: claims cited from sources the human picks, and one's own measurements and comparisons. The wiki does not describe the repository's own code or design: prose not bound to the code goes stale without anyone noticing. The agent does the bookkeeping: cross-references, freshness, contradictions.

## Before You Start

- Run `klevar --version` and `klevar lint --help`; trust them over this file.
- With no wiki yet, run `klevar init` and declare page types in `AGENTS.md` as the first pages need them.
- Read the wiki section of `AGENTS.md` (the bundle directory and page types) and the bundle's `index.md`.
- Sources live outside the repository: external specifications and standards, vendor and library documentation, papers and articles, notes from meetings and conversations. The repository's own code and pull requests are never a source; a disagreement with the code is a finding about the code.

## Steps

1. Read the source from its URI, through an authenticated CLI where it needs one (`gh`, a vendor CLI). Never store a copy of a source that has a URI. Ingest only the source asked for; list the further sources it links to as candidates for the user.
2. Tell the user the takeaways before writing; running unattended, put them in your report and continue. A question the source leaves open stays open on the page.
3. Read [the page format](references/page-format.md), then write the pages the takeaways need: an entity or concept worth returning to, not one page per source heading. A concept referred to from one place stays a paragraph on the page that uses it.
4. In the same change, add each new page's line to its directory's `index.md` (and to the bundle's `index.md` when it already lists that directory), and update every page whose claims the source supports, revises, or overturns; deferring plants a contradiction. A page out of date for another reason is a finding to report, not part of this ingest.
5. Run `klevar lint` and fix every error, and every warning on the pages you touched; report the other warnings.

When material arrives in bulk, first propose the structure it implies (which pages and types), then ingest topic by topic.

## Handed-Over Material

A file with no URI (an export, a paste, a transcript) goes under `raw/` at a path the user picks. A pasted text opens with one line stating who pasted it, from where, and when. Ask the user before committing anything under `raw/`; it may hold personal data or secrets.
