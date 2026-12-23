---
name: klevar-update
description: Brings a klevar wiki back in line with its sources and reviews what klevar lint cannot decide. Use when a source that a klevar wiki cites has changed, when pages are past their stale_after date, or when asked to check, audit, or refresh that wiki.
license: MIT
---

# Updating the Wiki

## Before You Start

- Run `klevar --version` and `klevar lint --help`; trust them over this file.
- Read the wiki section of `AGENTS.md` and the bundle's `index.md`.

## When a Source Changed

1. Find the pages that cite it. Each page pins the version it read, so search `sources[]` for the part that does not change: for a GitHub permalink, `github.com/<owner>/<repo>/blob/` and the path after the SHA; for another URI, the URI without its query; for a source with no URI, its `resource`.
2. Read the new version, and show the user which claims it changes.
3. Update those pages, following the page format in the `klevar-ingest` skill's `references/page-format.md`: rewrite the claims, move the permalink to the new commit, and set `x-klevar-accessed`. Set `generated` to yourself and the current time only when a claim changed, not for a moved permalink; keep `verified` as it is, since entries older than `generated.at` stop counting on their own.
4. Run `klevar lint` and fix every error, and every warning on the pages you touched; report the other warnings.

## When a Page Is Stale

`klevar lint` reports `stale` for a page whose `stale_after` has passed: it must be checked again, not that it is false.

1. Read every source again, at its newest version. When one cannot be read, leave the page as it is and report it.
2. Where a claim changed, continue with [When a Source Changed](#when-a-source-changed). Where nothing did, leave the text and `generated` alone and add your check to `verified`: `{ by: <agent>/<model-id>, at: <UTC date-time> }`.
3. Move `stale_after` to the next date the sources give, or remove it when they give none.

## When No Source Is Named

Asked to refresh or audit the wiki, look for the sources that changed, starting with the page that holds the oldest `x-klevar-accessed`:

1. Check every source of the page:
   - A GitHub permalink: compare the file at the pinned SHA with the default branch. Read on only when that file's content changed; other commits do not count.
   - Any other source: read it again and compare it with the claims that cite it. A newer date alone is not a change.
   - A source that cannot be read, or has no URI: leave the page as it is and report it.
2. Where a claim changed, continue with [When a Source Changed](#when-a-source-changed). Where nothing did, record the check as in step 2 of [When a Page Is Stale](#when-a-page-is-stale), set `x-klevar-accessed` to the date read, and move the permalink of a file that changed.

## Review

Run `klevar lint`, then read the pages for what it cannot decide:

- Contradictions between pages.
- Claims a newer source overturned.
- Pages no other page or index links to: search the bundle for each page's file name.
- Concepts that sources or other pages call by a name their page does not list in `x-klevar-synonyms`.
- Pages that drifted from the source they cite.
- Claims about something outside the repository that have neither a citation nor a statement that they are one's own measurement or comparison: check each against the thing it describes, then cite, correct, or report it.
- Pages or passages that describe the repository's own code or design: its behavior, specs, or conventions.

The source is the truth when fixing. A finding is a defect in a page, not a demand for a new one. Report every finding, or "none found".

Close by reporting, without acting on them:

- Concepts that now have a file's worth of references (see the `klevar-ingest` skill's `references/page-format.md`).
- The open questions the pages state, gathered into one list.
