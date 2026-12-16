---
title: "Troy's core runs: ingest, search, answers with citations"
date: 2026-12-16
tag: "Plan 1"
summary: "12 tasks, 41 tests. An independent review caught 4 important bugs — including common words like “là” making Troy think it had found something."
---

Plan 1 built Troy's backend core: reading local documents, chunking them by heading, embedding, storing them in a vector store, and answering questions with citations.

## What works
- Ingesting files and watched folders, skipping unchanged files.
- A job queue: at most 2 jobs at once, automatic retries, paused while chatting.
- Hybrid semantic + keyword search.
- Chat over WebSocket, emitting events that drive the orb's state.

## What we learned
The final review found that a single shared stopword such as “là” (“is”) made keyword search “find” a document, so Troy would cite irrelevant sources. Now semantic similarity decides whether anything was found; keywords only help ranking.
