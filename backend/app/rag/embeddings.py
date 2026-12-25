"""Deterministic local embedding function for offline-safe ChromaDB retrieval."""

from __future__ import annotations

import hashlib
import re
from typing import Any, Dict, List

import numpy as np
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
from chromadb.utils.embedding_functions import register_embedding_function

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def embed_text_vector(text: str, dimensions: int = 256) -> list[float]:
    """Build a deterministic L2-normalized feature-hash embedding from tokens, bigrams, and char trigrams."""
    vec = np.zeros(dimensions, dtype=np.float32)
    tokens = _TOKEN_RE.findall(text.lower())

    features: list[tuple[str, float]] = []
    for tok in tokens:
        features.append((f"w:{tok}", 2.0))
        if len(tok) >= 3:
            for i in range(len(tok) - 2):
                features.append((f"c:{tok[i : i + 3]}", 0.5))
    for i in range(len(tokens) - 1):
        features.append((f"b:{tokens[i]}_{tokens[i + 1]}", 1.5))

    for feat, weight in features:
        digest = hashlib.sha256(feat.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "little") % dimensions
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign * weight

    norm = float(np.linalg.norm(vec))
    if norm > 0.0:
        vec /= norm
    return vec.tolist()


@register_embedding_function
class DeterministicHashEmbeddingFunction(EmbeddingFunction[Documents]):
    """Zero-network ChromaDB embedding function compatible with Chroma 1.5.x serialization."""

    def __init__(self, dimensions: int = 256) -> None:
        self.dimensions = dimensions

    def __call__(self, input: Documents) -> Embeddings:
        return [np.array(embed_text_vector(doc, self.dimensions), dtype=np.float32) for doc in input]

    @staticmethod
    def name() -> str:
        return "marketmind_deterministic_hash"

    def default_space(self) -> str:
        return "cosine"

    def get_config(self) -> Dict[str, Any]:
        return {"dimensions": self.dimensions}

    @staticmethod
    def build_from_config(config: Dict[str, Any]) -> "DeterministicHashEmbeddingFunction":
        return DeterministicHashEmbeddingFunction(dimensions=int(config.get("dimensions", 256)))


def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    a = np.array(vec_a, dtype=np.float32)
    b = np.array(vec_b, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0.0:
        return 0.0
    return float(np.dot(a, b) / denom)
