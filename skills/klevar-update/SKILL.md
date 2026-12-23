---
name: klevar-update
description: Brings a klevar wiki back in line with its sources and reviews what klevar lint cannot decide. Use when a source that a klevar wiki cites has changed, or when asked to check, audit, or refresh that wiki.
license: MIT
---

# Updating the Wiki

## Before You Start

- Run `klevar --version` and `klevar lint --help`; trust them over this file.
- Read the wiki section of `AGENTS.md` and the bundle's `index.md`.

## When a Source Changed

1. Find the pages that cite it. Each page pins the version it read, so search `sources[]` for the part that does not change: for a GitHub permalink, `github.com/<owner>/<repo>/blob/` and the path after the SHA; for another URI, the URI without its query; for a source with no URI, its `resource`.
2. Read the new version, and show the user which claims it changes.
3. Update those pages, following the page format in the `klevar-ingest` skill's `references/page-format.md`: rewrite the claims, move the permalink to the new commit, and set `x-klevar-accessed`.
4. Run `klevar lint` and fix every error, and every warning on the pages you touched; report the other warnings.

## Review

Run `klevar lint`, then read the pages for what it cannot decide:

- Contradictions between pages.
- Claims a newer source overturned.
- Pages no other page or index links to: search the bundle for each page's file name.
- Pages that drifted from the source they cite.
- Pages or passages that describe the repository's own code or design: its behavior, specs, or conventions.

The source is the truth when fixing. A finding is a defect in a page, not a demand for a new one. Report every finding, or "none found".

Close by reporting, without acting on them:

- Concepts that now have a file's worth of references (see the `klevar-ingest` skill's `references/page-format.md`).
- The open questions the pages state, gathered into one list.
