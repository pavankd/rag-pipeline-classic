from typing import List,Dict,Optional
from rag_pipeline_classic.config import (PINECONE_NAMESPACE,
                    TOP_K,
                    PINECONE_RERANKING_MODEL,
                    RERANK_TOP_N
)
from rag_pipeline_classic.retrieval import _get_index, source_filter


def search_and_rerank(query:str, top_k:int = TOP_K, top_n:int = RERANK_TOP_N,
                      sources:Optional[List[str]] = None)-> List[Dict]:
    if not query or not query.strip():
        raise ValueError("query must be a non-empty string")
    if top_k < 1 or top_n < 1:
        raise ValueError("top_k and top_n must be >= 1")
    top_n = min(top_n, top_k)  # can't rerank more docs than were retrieved

    index = _get_index()

    reranked = index.search(
        namespace=PINECONE_NAMESPACE,
        top_k=top_k,
        inputs={"text":query},
        filter=source_filter(sources),
        rerank={
            "model":PINECONE_RERANKING_MODEL,
            "top_n": top_n,
            "rank_fields":["chunk_text"]
        },
        fields=["chunk_text","source","pages"],
    )

    hits=[]
    for item in reranked.result.hits:
        fields = item.fields or {}
        hits.append(
            {
                "id":item.id,
                "score":item.score,  # reranker relevance score, not vector similarity
                "chunk_text":fields.get("chunk_text",""),
                "source":fields.get("source",""),
                "pages": fields.get("pages","")
            }
        )
    return hits


if __name__ == "__main__":
    from rag_pipeline_classic.retrieval import search

    q = "How much did Google grow?"
    print("Top-k (vector search):")
    for h in search(q, top_k=5):
        print(f"  {h['score']:.3f}  {h['id']}  {h['chunk_text'][:80]}")
    print("Reranked:")
    for h in search_and_rerank(q, top_k=5, top_n=3):
        print(f"  {h['score']:.3f}  {h['id']}  {h['chunk_text'][:80]}")
