"""End-to-end RAG check: ingest docs/, verify upload, compare retrieval vs reranked order.

Run: uv run python -m rag_pipeline_classic.testscript
"""
import glob
import time

from rag_pipeline_classic.config import PINECONE_NAMESPACE
from rag_pipeline_classic.embedding import _get_or_create_index, is_file_ingested, upsert_chunks
from rag_pipeline_classic.ingestion import ingest_document
from rag_pipeline_classic.reranker import search_and_rerank
from rag_pipeline_classic.retrieval import search

QUESTIONS = [
    "What was Apple's total net sales for the quarter?",
    "What were NIKE's total revenues in fiscal 2025?",
    "What are NIKE's main risks related to its supply chain?",
]

# 1. Upload both documents (skipped if already ingested)
last_ids = {}
for path in sorted(glob.glob("docs/*.pdf")):
    records = ingest_document(path)
    upsert_chunks(records)
    last_ids[records[0]["source"]] = records[-1]["id"]

# 2. Verify upload (Pinecone is eventually consistent, so retry for a bit)
for source, last_id in last_ids.items():
    for _ in range(30):
        if is_file_ingested(last_id):
            break
        time.sleep(2)
    print(f"{source}: {'UPLOADED' if is_file_ingested(last_id) else 'MISSING'}")
stats = _get_or_create_index().describe_index_stats()
print(f"Records in namespace '{PINECONE_NAMESPACE}': {stats.namespaces[PINECONE_NAMESPACE].vector_count}\n")

# 3. Retrieval vs rerank for each question
for q in QUESTIONS:
    retrieved = search(q, top_k=10)
    reranked = search_and_rerank(q, top_k=10, top_n=5)
    orig_rank = {h["id"]: i for i, h in enumerate(retrieved, start=1)}

    print("=" * 100, f"\nQ: {q}")
    print("\n  Simple retrieval (top 5 of 10):")
    for i, h in enumerate(retrieved[:5], start=1):
        print(f"   {i}. {h['score']:.3f}  {h['source']} p.{h['pages']:<6} {h['chunk_text'][:70]}")
    print("\n  Reranked (top 5)          [was #N in retrieval]:")
    for i, h in enumerate(reranked, start=1):
        was = orig_rank.get(h["id"], "-")
        move = "" if was == i else f"  <-- moved from #{was}"
        print(f"   {i}. {h['score']:.3f}  {h['source']} p.{h['pages']:<6} {h['chunk_text'][:70]}{move}")
    same = [h["id"] for h in retrieved[:5]] == [h["id"] for h in reranked]
    print(f"\n  Order changed by reranker: {'NO' if same else 'YES'}\n")

# 4. Full RAG flow: question -> retrieved -> reranked -> answer with citations
from rag_pipeline_classic.generation import generate_answer


def ask(q: str):
    print("=" * 100, f"\nUSER QUESTION: {q}\n")
    print("RETRIEVED CHUNKS (vector search, top 10):")
    for i, h in enumerate(search(q, top_k=10), start=1):
        print(f"  {i:>2}. {h['score']:.3f}  p.{h['pages']:<6} {h['chunk_text'][:80]}")
    reranked = search_and_rerank(q, top_k=10, top_n=5)
    print("\nRERANKED CHUNKS (top 5, sent to LLM):")
    for i, h in enumerate(reranked, start=1):
        print(f"  [{i}] {h['score']:.3f}  p.{h['pages']:<6} {h['chunk_text'][:80]}")
    print("\nFINAL ANSWER:\n" + generate_answer(q, reranked) + "\n")


ask("How much did NIKE Direct revenues decline in fiscal 2025 and why?")
