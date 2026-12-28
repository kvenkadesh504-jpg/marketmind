"""Tests for Phase 2C ChromaDB Brand Knowledge RAG, offline retrieval, and Brand Guard safety."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import pytest

from app.agents.content_agent import run_content_agent
from app.config.settings import get_settings
from app.rag import (
    CODEUP_BRAND_DOCUMENTS,
    GENERIC_BRAND_GOVERNANCE_DOCUMENTS,
    GENERIC_GOVERNANCE_SOURCE,
    BrandKnowledgeStore,
    chunk_brand_documents,
    format_retrieved_context,
)
from app.services.brand_guard import evaluate_claim_safety, validate_content_with_brand_guard
from app.services.llm_gateway import LLMGateway


def test_chroma_persistent_ingestion_and_reload(tmp_path: Path) -> None:
    chroma_dir = tmp_path / "chroma_store"
    store = BrandKnowledgeStore(persist_dir=chroma_dir, rag_mode="chroma")

    ingested = store.ingest_documents(CODEUP_BRAND_DOCUMENTS)
    assert ingested >= len(CODEUP_BRAND_DOCUMENTS)
    assert chroma_dir.exists()

    # Re-open a fresh BrandKnowledgeStore pointing to the same persistent directory
    reloaded = BrandKnowledgeStore(persist_dir=chroma_dir, rag_mode="chroma")
    assert reloaded.count_chunks() == ingested

    # Idempotent upsert preserves exact chunk count
    reloaded.ingest_documents(CODEUP_BRAND_DOCUMENTS)
    assert reloaded.count_chunks() == ingested


def test_relevant_retrieval_across_categories_and_source_traceability(tmp_path: Path) -> None:
    store = BrandKnowledgeStore(persist_dir=tmp_path / "chroma_cats", rag_mode="chroma")
    store.ingest_documents(CODEUP_BRAND_DOCUMENTS)

    queries_and_expected = [
        ("beginner-friendly Python Java Web Development free introductory session", "approved_claims"),
        ("guaranteed jobs placements salaries certification superlatives", "prohibited_claims"),
        ("friendly educational motivating short sentences explain technical terms", "brand_voice"),
        ("Register for a Free Introductory Session Explore Courses Start Today", "approved_ctas"),
        ("one registration per email consent checkbox unchecked ROAS A/B testing", "campaign_restrictions"),
    ]

    for query, expected_cat in queries_and_expected:
        res = store.retrieve(query, top_k=3)
        assert res.retrieval_mode == "chroma"
        assert len(res.results) >= 1
        categories_found = {c.category for c in res.results}
        assert expected_cat in categories_found

        for chunk in res.results:
            meta = chunk.to_source_metadata()
            assert meta["source"] == "Day 1 Marketing Team Handoff.pdf"
            assert meta["section"]
            assert meta["owner"]
            assert meta["chunk_id"]
            assert isinstance(meta["is_approved_claim"], bool)


def test_irrelevant_query_returns_empty_results(tmp_path: Path) -> None:
    store = BrandKnowledgeStore(persist_dir=tmp_path / "chroma_irrelevant", rag_mode="chroma")
    store.ingest_documents(CODEUP_BRAND_DOCUMENTS)

    res = store.retrieve("quantum rocket propulsion sourdough recipe astronomy")
    assert res.results == []
    assert res.empty_reason is not None


def test_missing_documents_handled_gracefully(tmp_path: Path) -> None:
    # Un-ingested Chroma store
    chroma_empty = BrandKnowledgeStore(persist_dir=tmp_path / "chroma_empty", rag_mode="chroma")
    res_chroma = chroma_empty.retrieve("Python beginner courses")
    assert res_chroma.results == []
    assert res_chroma.empty_reason == "No brand guideline documents are ingested."

    # Un-ingested offline store
    offline_empty = BrandKnowledgeStore(rag_mode="offline")
    res_offline = offline_empty.retrieve("Python beginner courses")
    assert res_offline.results == []
    assert res_offline.empty_reason == "No brand guideline documents are ingested."


def test_prohibited_claim_not_approved_despite_high_rag_similarity(tmp_path: Path) -> None:
    store = BrandKnowledgeStore(persist_dir=tmp_path / "chroma_safety", rag_mode="chroma")
    store.ingest_documents(CODEUP_BRAND_DOCUMENTS)

    # Query closely matches text inside prohibited_claims chunk
    retrieval = store.retrieve("Guaranteed jobs placements or salaries with certification")
    assert len(retrieval.results) >= 1
    assert any(c.category == "prohibited_claims" and c.is_approved_claim is False for c in retrieval.results)

    # Brand Guard must deterministically REJECT regardless of high retrieval similarity
    retrieved_ctx = format_retrieved_context(retrieval)
    decision, reasons = evaluate_claim_safety(
        "100% guaranteed job and salary package with guaranteed certification!",
        retrieved_chunks=retrieved_ctx,
    )
    assert decision == "REJECT"
    assert any("Prohibited claim" in r for r in reasons)

    # Unrecognized non-approved claim without prohibited regex still never auto-passes
    ungrounded_decision, _ = evaluate_claim_safety(
        "Secret proprietary shortcut method",
        retrieved_chunks=retrieved_ctx,
    )
    assert ungrounded_decision == "REVIEW"

    # Full validate_content_with_brand_guard remains deterministic component
    guard_report = validate_content_with_brand_guard(
        {
            "variants": [
                {
                    "ad_variant": "BAD-RAG-01",
                    "headline": "Best in India Guaranteed Placement",
                    "body_copy": "100% guaranteed job in Python.",
                    "cta": "Explore Courses",
                }
            ]
        }
    )
    assert guard_report["overall_status"] == "REJECT"


def test_offline_deterministic_rag_mode() -> None:
    store = BrandKnowledgeStore(rag_mode="offline")
    count = store.ingest_documents(CODEUP_BRAND_DOCUMENTS)
    assert count == len(chunk_brand_documents(CODEUP_BRAND_DOCUMENTS))

    res = store.retrieve("short sentences beginner-friendly free introductory session")
    assert res.retrieval_mode == "offline"
    assert len(res.results) >= 1
    assert all(c.source == "Day 1 Marketing Team Handoff.pdf" for c in res.results)
    assert store.retrieve("unrelated submarine metallurgy").results == []


def test_content_agent_passes_retrieved_context_to_llm_gateway(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RAG_MODE", "chroma")
    monkeypatch.setenv("CHROMA_PERSIST_DIR", str(tmp_path / "agent_chroma"))
    monkeypatch.setenv("LLM_MODE", "live")
    monkeypatch.setenv("GEMINI_API_KEY", "AIzaMockKey12345")
    get_settings.cache_clear()

    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key="AIzaMockKey12345",
        groq_api_key="",
        max_retries=0,
    )
    captured_system_instructions: list[str] = []

    def _fake_gemini(*, prompt: str, system_instruction: str, schema: type) -> str:
        captured_system_instructions.append(system_instruction)
        return json.dumps(
            {
                "data_label": "Sample Business Profile",
                "brand_tone_applied": "Clear, simple, encouraging, honest",
                "variants": [
                    {
                        "ad_id": "01",
                        "ad_variant": "01-A",
                        "angle": "Python beginner",
                        "target_persona": "Coding beginner",
                        "channel": "Meta",
                        "headline": "Start Python From Scratch",
                        "body_copy": "Want to learn coding? Start with Python basics.",
                        "cta": "Explore Courses",
                        "ab_pair_id": "AB-01",
                        "changed_variable": "cta",
                    }
                ],
                "ab_test_rule_note": "Single-variable test.",
                "retrieved_sources": [],
            }
        )

    with (
        patch("app.agents.content_agent.get_llm_gateway", return_value=gateway),
        patch.object(gateway, "_invoke_gemini", side_effect=_fake_gemini),
    ):
        output = run_content_agent({"brand_tone": "Encouraging", "product_or_offer": "Python basics"})

    assert len(captured_system_instructions) == 1
    assert "[BRAND KNOWLEDGE CONTEXT - REFERENCE ONLY]" in captured_system_instructions[0]
    assert GENERIC_GOVERNANCE_SOURCE in captured_system_instructions[0]
    assert "CodeUp" not in captured_system_instructions[0]
    assert len(output["retrieved_sources"]) >= 1
    assert all(s["source"] == GENERIC_GOVERNANCE_SOURCE for s in output["retrieved_sources"])
    get_settings.cache_clear()


def test_default_rag_ingestion_excludes_codeup_claims(tmp_path: Path) -> None:
    """Default governance ingestion must never contaminate unrelated businesses with CodeUp data."""
    store = BrandKnowledgeStore(persist_dir=tmp_path / "generic_chroma", rag_mode="chroma")
    count = store.ensure_ingested()
    assert count == len(chunk_brand_documents(GENERIC_BRAND_GOVERNANCE_DOCUMENTS))

    result = store.retrieve(
        "approved claims prohibited claims brand voice CTAs Python Java CodeUp",
        top_k=10,
    )
    assert len(result.results) >= 1
    combined_text = " ".join(chunk.text for chunk in result.results)
    assert "codeup" not in combined_text.lower()
    assert "python" not in combined_text.lower()
    assert "java" not in combined_text.lower()
    assert "free introductory session" not in combined_text.lower()
    assert all(chunk.source == GENERIC_GOVERNANCE_SOURCE for chunk in result.results)
