---
name: klevar-query
description: Answers a question from a klevar wiki, citing its pages and sources. Use when a question can be answered from a wiki that the project's AGENTS.md declares as a klevar wiki.
license: MIT
---

# Answering from the Wiki

Read the wiki section of `AGENTS.md` for the bundle directory, and start from the bundle's `index.md`.

## Steps

1. Find the pages: descend from the index, and search every page's `title`, `description`, and `x-klevar-synonyms` for the question's own words, since the wiki may use another name.
2. Weigh each page by its frontmatter before relying on it:
   - `status: deprecated` is not current: follow `superseded_by`, and use the old page only for a question about the past, saying so. Any other value than `draft`, `stable`, or none is not current either.
   - Prefer a human-reviewed page: a `verified` entry whose `by` starts with `human:` and whose `at` is not earlier than `generated.at`. An earlier entry says nothing about the present text.
   - When `stale_after` has passed or is not a date, say that the page is due for a check.
3. Go from the pages to the sources they cite. Read a source when the page's wording does not settle the question.
4. Answer with citations: the page path for what the wiki says, and the source's title and URI for what the page rests on. When a source cannot be read (private, encrypted, behind a login), say that the claim rests on the page alone.
5. Say so when the wiki does not answer the question, or when its pages disagree. Do not fill the gap from outside the wiki without labelling it.

When the answer synthesizes something no page says yet, ask "should this become a page?" and file it only on a yes: load the `klevar-ingest` skill and follow it, including its `klevar lint` step.
