# Nexus AI

**Multimodal AI assistant with persistent memory, evidence-oriented deep research and a secure document ingestion pipeline.**

> Development prototype. Work is paused at the document embedding integration checkpoint. Not a production-ready or fully reproducible deployment.

## Engineering highlights

- Multi-model LLM catalog, tool-enabled chat and streamed responses.
- PostgreSQL-backed conversation history and user-scoped memory.
- Multi-stage web research using Tavily, evidence analysis, cited reports and job progress tracking.
- Image generation via tool calls and a dedicated studio with asynchronous status tracking.
- Document ingestion with extension and signature validation, ClamAV scanning, fail-closed behavior, PDF/text extraction and PostgreSQL storage.
- Recursive text splitting, pgvector storage schema and a queued Qwen3 embedding worker prototype.

## Architecture

```mermaid
flowchart TD
    UI[React / TypeScript frontend] --> API[n8n webhooks]
    API --> Chat[Chat and streaming agents]
    API --> Research[Deep research pipeline]
    API --> Images[Image generation and status]
    Chat --> LLM[OpenAI-compatible LLM provider]
    Research --> Search[Tavily search and extract]
    Research --> LLM
    Images --> IMG[Image provider]
    Chat --> DB[(Supabase PostgreSQL)]
    Research --> DB
    Images --> DB
    Upload[Document upload API - local prototype] --> Validate[Validate file]
    Validate --> AV[ClamAV / ClamD]
    AV --> Extract[PDF / text extraction]
    Extract --> DB
    DB --> Split[Recursive text splitter]
    Split --> Queue[Embedding job queue]
    Queue -. integration pending .-> Worker[Colab Qwen3 embedding worker]
    Worker -. vector write pending .-> DB
```

## Technology

React, TypeScript, Vite, n8n, Supabase PostgreSQL, pgvector, LangChain JS text splitters, Tavily, ClamAV, Python, Sentence Transformers and Google Colab.

## Repository layout

- `frontend/`: Vite application (copy from the reviewed local project).
- `workflows/`: fourteen sanitized n8n workflows. Credentials must be configured again; sub-workflow links need verification after import.
- `database/`: metadata recovery and SQL migration work in progress.
- `notebooks/`: optional embedding experiments; include only after source and output review.
- `docs/`: architecture and restore notes.

## Local setup (outline)

1. Install Node.js and the n8n version compatible with the exported workflows; install ClamAV for the document pipeline.
2. Create a fresh Supabase project and apply reviewed database migrations once complete. The current recovered SQL draft is not a migration.
3. Import the workflows while inactive. Rebind PostgreSQL, LLM/image and Tavily credentials in n8n. Verify child-workflow IDs and error workflow links before activation.
4. Configure n8n Code node dependencies (`net` and `@langchain/textsplitters`) for the local scanner and splitter only, following the runner's allowlist requirements. Keep ClamD on a private interface.
5. From `frontend/`, install dependencies using `npm ci` if a compatible lockfile is present; run `npm run dev`. Use the existing Vite proxy configuration to connect to local n8n.
6. Test with synthetic data. Do not expose unauthenticated prototype webhooks publicly.

Typical local endpoints: frontend `http://localhost:5173`, n8n `http://localhost:5678`. These are development defaults, not a live demo.

## Development status

See [PROJECT_STATUS.md](PROJECT_STATUS.md) and [SECURITY.md](SECURITY.md). Historical development checks are not a new security audit. Embedding completion, hybrid retrieval, reranking, attachment UI and authenticated deployment remain unfinished.
