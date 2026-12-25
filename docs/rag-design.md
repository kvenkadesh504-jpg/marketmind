# MarketMind AI — ChromaDB Brand Knowledge RAG Design (Phase 2C)

## Overview

`backend/app/rag/` provides persistent local ChromaDB vector storage and deterministic offline retrieval over CodeUp Academy's brand guidelines (`Day 1 Marketing Team Handoff.pdf`).

## Components

- `knowledge_docs.py` — Canonical brand documents covering all five categories (`approved_claims`, `prohibited_claims`, `brand_voice`, `approved_ctas`, `campaign_restrictions`) and deterministic overlapping chunker (`chunk_brand_documents`) preserving `doc_id`, `chunk_id`, `category`, `title`, `source`, `section`, `owner`, and `is_approved_claim`.
- `embeddings.py` — `DeterministicHashEmbeddingFunction` (256-dim L2-normalized token/bigram/char-trigram hashing) compatible with ChromaDB 1.5.x serialization and requiring zero external model downloads.
- `brand_store.py` — `BrandKnowledgeStore` supporting:
  - `RAG_MODE=chroma` (default): Persistent local `chromadb.PersistentClient(path=settings.chroma_persist_dir)` with cosine distance (`hnsw:space=cosine`) and category metadata filters.
  - `RAG_MODE=offline`: In-memory deterministic cosine retrieval with identical chunk metadata and relevance thresholds.
  - Relevance gating (`rag_min_score` + lexical overlap guard) so irrelevant or empty stores return `[]` with an explicit `empty_reason`.

## Safety Boundaries

- **Brand Guard remains deterministic:** `backend/app/services/brand_guard.py` (`evaluate_claim_safety`, `validate_content_with_brand_guard`) enforces prohibited claim patterns and CTA allowlists independently. Similarity in retrieved chunks never promotes an unsupported or prohibited claim to approved.
- **Agents integrate via `LLMGateway`:** `Customer Intelligence`, `Marketing Strategy`, and `Creative Content` agents retrieve relevant guidelines, pass them into `LLMGateway.generate_structured(..., retrieved_context=...)`, and persist source metadata on outputs.
