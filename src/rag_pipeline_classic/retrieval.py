from typing import List,Dict,Optional
from pinecone import Pinecone
from rag_pipeline_classic.config import (PINECONE_API_KEY,
                    PINECONE_INDEX_NAME,
                    PINECONE_NAMESPACE,
                    TOP_K
)

_pc = None
_index = None

def _get_client() -> Pinecone:
    global _pc
    if _pc is None:
        if not PINECONE_API_KEY:
            raise RuntimeError("PINECONE_API_KEY is not set. Add it to your .env file.")
        _pc = Pinecone(api_key=PINECONE_API_KEY)
    return _pc

def _get_index():
    global _index
    if _index is None:
        pc = _get_client()
        if not pc.has_index(PINECONE_INDEX_NAME):
            raise RuntimeError(
                f"Pinecone index '{PINECONE_INDEX_NAME}' does not exist. Ingest documents first."
            )
        _index = pc.Index(PINECONE_INDEX_NAME)
    return _index

def source_filter(sources:Optional[List[str]]):
    """Pinecone metadata filter restricting results to the given documents (None = all)."""
    return {"source": {"$in": list(sources)}} if sources else None

def search(query:str, top_k:int = TOP_K, sources:Optional[List[str]] = None)-> List[Dict]:
    if not query or not query.strip():
        raise ValueError("query must be a non-empty string")
    if top_k < 1:
        raise ValueError("top_k must be >= 1")

    index = _get_index()

    results = index.search(
        namespace=PINECONE_NAMESPACE,
        top_k=top_k,
        inputs={"text":query},
        filter=source_filter(sources),
        fields=["chunk_text","source","pages"],
    )

    hits=[]
    for item in results.result.hits:
        fields = item.fields or {}
        hits.append(
            {
                "id":item.id,
                "score":item.score,
                "chunk_text":fields.get("chunk_text",""),
                "source":fields.get("source",""),
                "pages": fields.get("pages","")
            }
        )
    return hits


if __name__ == "__main__":
    for hit in search("How much did Google grow?", top_k=3):
        print(f"{hit['score']:.3f}  {hit['id']}  {hit['chunk_text'][:80]}")
