"""ChromaDB persistent local vector store & offline deterministic brand retrieval."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Sequence

import chromadb

from app.config.settings import RAGMode, Settings, get_settings
from app.rag.embeddings import (
    DeterministicHashEmbeddingFunction,
    cosine_similarity,
    embed_text_vector,
)
from app.rag.knowledge_docs import (
    GENERIC_BRAND_GOVERNANCE_DOCUMENTS,
    BrandCategory,
    BrandGuidelineChunk,
    BrandGuidelineDocument,
    chunk_brand_documents,
)

COLLECTION_NAME = "marketmind_governance_guidelines"
_WORD_RE = re.compile(r"[a-z0-9]{2,}")


@dataclass(frozen=True)
class RetrievedBrandChunk:
    chunk_id: str
    doc_id: str
    text: str
    score: float
    category: str
    title: str
    source: str
    section: str
    owner: str
    is_approved_claim: bool
    retrieval_mode: RAGMode

    def to_source_metadata(self) -> dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "doc_id": self.doc_id,
            "category": self.category,
            "title": self.title,
            "source": self.source,
            "section": self.section,
            "owner": self.owner,
            "is_approved_claim": self.is_approved_claim,
            "score": round(self.score, 4),
            "retrieval_mode": self.retrieval_mode,
        }


@dataclass(frozen=True)
class BrandKnowledgeRetrievalResult:
    query: str
    retrieval_mode: RAGMode
    results: list[RetrievedBrandChunk] = field(default_factory=list)
    empty_reason: str | None = None


class BrandKnowledgeStore:
    """Manages ingestion and retrieval of generic governance rules and optional business brand guidelines."""

    def __init__(
        self,
        *,
        settings: Settings | None = None,
        persist_dir: Path | None = None,
        rag_mode: RAGMode | None = None,
        min_score: float | None = None,
    ) -> None:
        cfg = settings or get_settings()
        self._rag_mode: RAGMode = rag_mode or cfg.rag_mode
        self._persist_dir = persist_dir or cfg.chroma_persist_dir
        self._min_score = min_score if min_score is not None else cfg.rag_min_score
        self._embedding_fn = DeterministicHashEmbeddingFunction(dimensions=256)
        self._offline_chunks: list[BrandGuidelineChunk] = []
        self._client: chromadb.ClientAPI | None = None

    def _get_collection(self):
        if self._client is None:
            self._persist_dir.mkdir(parents=True, exist_ok=True)
            self._client = chromadb.PersistentClient(path=str(self._persist_dir))
        return self._client.get_or_create_collection(
            name=COLLECTION_NAME,
            embedding_function=self._embedding_fn,
            metadata={"hnsw:space": "cosine"},
        )

    def count_chunks(self) -> int:
        if self._rag_mode == "offline":
            return len(self._offline_chunks)
        return int(self._get_collection().count())

    def ingest_documents(
        self,
        documents: Sequence[BrandGuidelineDocument] | None = None,
        *,
        max_chars: int = 240,
        overlap: int = 40,
    ) -> int:
        """Chunk and upsert brand guideline documents with source metadata."""
        target_docs = (
            list(documents)
            if documents is not None
            else list(GENERIC_BRAND_GOVERNANCE_DOCUMENTS)
        )
        chunks = chunk_brand_documents(target_docs, max_chars=max_chars, overlap=overlap)
        if not chunks:
            return 0

        if self._rag_mode == "offline":
            existing = {chunk.chunk_id: chunk for chunk in self._offline_chunks}
            for chunk in chunks:
                existing[chunk.chunk_id] = chunk
            self._offline_chunks = list(existing.values())
            return len(chunks)

        collection = self._get_collection()
        collection.upsert(
            ids=[c.chunk_id for c in chunks],
            documents=[c.text for c in chunks],
            metadatas=[
                {
                    "doc_id": c.doc_id,
                    "chunk_index": c.chunk_index,
                    "title": c.title,
                    "category": c.category,
                    "source": c.source,
                    "section": c.section,
                    "owner": c.owner,
                    "is_approved_claim": c.is_approved_claim,
                }
                for c in chunks
            ],
        )
        return len(chunks)

    def ensure_ingested(self) -> int:
        """Ingest business-agnostic governance documents if the store is currently empty."""
        current_count = self.count_chunks()
        if current_count == 0:
            return self.ingest_documents(GENERIC_BRAND_GOVERNANCE_DOCUMENTS)
        return current_count

    def retrieve(
        self,
        query: str,
        *,
        top_k: int = 4,
        categories: Sequence[BrandCategory] | None = None,
        min_score: float | None = None,
    ) -> BrandKnowledgeRetrievalResult:
        """Retrieve relevant brand guideline chunks with source metadata and relevance gating."""
        clean_query = query.strip()
        if not clean_query:
            return BrandKnowledgeRetrievalResult(
                query=query,
                retrieval_mode=self._rag_mode,
                results=[],
                empty_reason="Empty retrieval query.",
            )

        total_chunks = self.count_chunks()
        if total_chunks == 0:
            return BrandKnowledgeRetrievalResult(
                query=clean_query,
                retrieval_mode=self._rag_mode,
                results=[],
                empty_reason="No brand guideline documents are ingested.",
            )

        threshold = self._min_score if min_score is None else min_score
        query_terms = set(_WORD_RE.findall(clean_query.lower()))

        if self._rag_mode == "offline":
            return self._retrieve_offline(
                clean_query,
                query_terms=query_terms,
                top_k=top_k,
                categories=categories,
                threshold=threshold,
            )

        collection = self._get_collection()
        where_filter: dict[str, Any] | None = None
        if categories:
            if len(categories) == 1:
                where_filter = {"category": categories[0]}
            else:
                where_filter = {"category": {"$in": list(categories)}}

        n_results = min(top_k, total_chunks)
        query_kwargs: dict[str, Any] = {
            "query_texts": [clean_query],
            "n_results": n_results,
            "include": ["documents", "metadatas", "distances"],
        }
        if where_filter is not None:
            query_kwargs["where"] = where_filter

        raw = collection.query(**query_kwargs)
        ids = (raw.get("ids") or [[]])[0]
        docs = (raw.get("documents") or [[]])[0]
        metas = (raw.get("metadatas") or [[]])[0]
        dists = (raw.get("distances") or [[]])[0]

        matched: list[RetrievedBrandChunk] = []
        for chunk_id, doc_text, meta, dist in zip(ids, docs, metas, dists):
            score = max(0.0, 1.0 - float(dist))
            doc_terms = set(_WORD_RE.findall(str(doc_text).lower()))
            title_terms = set(_WORD_RE.findall(str((meta or {}).get("title", "")).lower()))
            has_lexical_overlap = bool(query_terms & (doc_terms | title_terms))
            if score < threshold or not has_lexical_overlap:
                continue
            meta_dict = meta or {}
            matched.append(
                RetrievedBrandChunk(
                    chunk_id=str(chunk_id),
                    doc_id=str(meta_dict.get("doc_id", "")),
                    text=str(doc_text),
                    score=score,
                    category=str(meta_dict.get("category", "")),
                    title=str(meta_dict.get("title", "")),
                    source=str(meta_dict.get("source", "")),
                    section=str(meta_dict.get("section", "")),
                    owner=str(meta_dict.get("owner", "")),
                    is_approved_claim=bool(meta_dict.get("is_approved_claim", False)),
                    retrieval_mode="chroma",
                )
            )

        if not matched:
            return BrandKnowledgeRetrievalResult(
                query=clean_query,
                retrieval_mode="chroma",
                results=[],
                empty_reason="No relevant brand guidelines matched the query above threshold.",
            )

        return BrandKnowledgeRetrievalResult(
            query=clean_query,
            retrieval_mode="chroma",
            results=matched,
        )

    def _retrieve_offline(
        self,
        clean_query: str,
        *,
        query_terms: set[str],
        top_k: int,
        categories: Sequence[BrandCategory] | None,
        threshold: float,
    ) -> BrandKnowledgeRetrievalResult:
        query_vec = embed_text_vector(clean_query, dimensions=256)
        allowed_categories = set(categories) if categories else None

        scored: list[RetrievedBrandChunk] = []
        for chunk in self._offline_chunks:
            if allowed_categories is not None and chunk.category not in allowed_categories:
                continue
            chunk_vec = embed_text_vector(chunk.text, dimensions=256)
            score = max(0.0, cosine_similarity(query_vec, chunk_vec))
            doc_terms = set(_WORD_RE.findall(chunk.text.lower()))
            title_terms = set(_WORD_RE.findall(chunk.title.lower()))
            if score < threshold or not (query_terms & (doc_terms | title_terms)):
                continue
            scored.append(
                RetrievedBrandChunk(
                    chunk_id=chunk.chunk_id,
                    doc_id=chunk.doc_id,
                    text=chunk.text,
                    score=score,
                    category=chunk.category,
                    title=chunk.title,
                    source=chunk.source,
                    section=chunk.section,
                    owner=chunk.owner,
                    is_approved_claim=chunk.is_approved_claim,
                    retrieval_mode="offline",
                )
            )

        scored.sort(key=lambda item: item.score, reverse=True)
        top_results = scored[:top_k]
        if not top_results:
            return BrandKnowledgeRetrievalResult(
                query=clean_query,
                retrieval_mode="offline",
                results=[],
                empty_reason="No relevant brand guidelines matched the query above threshold.",
            )

        return BrandKnowledgeRetrievalResult(
            query=clean_query,
            retrieval_mode="offline",
            results=top_results,
        )


def format_retrieved_context(retrieval: BrandKnowledgeRetrievalResult) -> list[dict[str, Any]]:
    """Serialize retrieved brand chunks with explicit approval metadata for LLMGateway."""
    return [
        {
            "chunk_id": chunk.chunk_id,
            "source": chunk.source,
            "section": chunk.section,
            "category": chunk.category,
            "is_approved_claim": chunk.is_approved_claim,
            "text": chunk.text,
            "score": round(chunk.score, 4),
        }
        for chunk in retrieval.results
    ]


def get_brand_knowledge_store() -> BrandKnowledgeStore:
    """Create a BrandKnowledgeStore configured from settings and ensure default guidelines are ingested."""
    store = BrandKnowledgeStore(settings=get_settings())
    store.ensure_ingested()
    return store
