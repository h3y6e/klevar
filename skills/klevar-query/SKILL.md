---
name: klevar-query
description: Answers a question from a klevar wiki, citing its pages and sources. Use when a question can be answered from a wiki that the project's AGENTS.md declares as a klevar wiki.
license: MIT
---

# Answering from the Wiki

Read the wiki section of `AGENTS.md` for the bundle directory, and start from the bundle's `index.md`.

## Steps

1. Descend from the index to the pages, and from the pages to the sources they cite. Read a source when the page's wording does not settle the question.
2. Answer with citations: the page path for what the wiki says, and the source's title and URI for what the page rests on. When a source cannot be read (private, encrypted, behind a login), say that the claim rests on the page alone.
3. Say so when the wiki does not answer the question, or when its pages disagree. Do not fill the gap from outside the wiki without labelling it.

When the answer synthesizes something no page says yet, ask "should this become a page?" and file it only on a yes: load the `klevar-ingest` skill and follow it, including its `klevar lint` step.
