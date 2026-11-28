from typing import List,Dict
from langchain_openai import ChatOpenAI
from pydantic import SecretStr
from rag_pipeline_classic.config import OPENAI_API_KEY,OPENAI_MODEL,MAX_TOKENS,TEMPERATURE

_llm = None

def _get_llm() -> ChatOpenAI:
    global _llm
    if _llm is None:
        if not OPENAI_API_KEY:
            raise RuntimeError("OPENAI_API_KEY is not set. Add it to your .env file.")
        _llm = ChatOpenAI(
            model=OPENAI_MODEL,
            api_key=SecretStr(OPENAI_API_KEY),
            max_completion_tokens=MAX_TOKENS,
            temperature=TEMPERATURE
        )
    return _llm

SYSTEM_PROMPT = """You are a helpful assistant that answers questions based on the provided context.
Answer using ONLY the information in the context chunks below. Synthesize information across multiple chunks when needed to build a complete answer.
If the context contains partial information relevant to the question, provide what you can and clearly state what is missing.
Only say "I don't have enough information" if the context contains absolutely nothing relevant.

CITATION RULES:
- Each context chunk is labeled [1], [2], etc. with its source document and page number(s).
- When you use information from a chunk, cite it inline like [1], [2], etc.
- Combine data from multiple chunks and sources when the question requires it.
- At the end of your answer, add a "References" section listing each cited source with page numbers.
- Format: [n] source_filename, p.X

Example:
Apple's Q4 revenue was $94.9 billion [1], with Services reaching a record $25 billion [2].

References:
[1] Apple_Q24.pdf, p.3
[2] Apple_Q24.pdf, p.5"""

def build_context_block(chunks:List[Dict])-> str:
    parts=[]
    for i,c in enumerate(chunks, start=1):
        source=c.get("source","unknown")
        pages=c.get("pages","")
        text=c.get("chunk_text","")
        page_label=f", p.{pages}" if pages else ""
        parts.append(f"[{i}] (source: {source}{page_label})\n{text}")
    return "\n\n".join(parts)

def generate_answer(query:str,chunks:List[Dict])->str:
    if not isinstance(query, str) or not query.strip():
        raise ValueError("query must be a non-empty string")
    query = query.strip()

    if not chunks:
        return "I don't have enough information to answer that."

    context=build_context_block(chunks)

    messages=[
        ("system",SYSTEM_PROMPT),
        ("human",f"Context:\n{context}\n\n---\nQuestion: {query}")
    ]

    ai_msg = _get_llm().invoke(messages)

    return ai_msg.content


if __name__ == "__main__":
    from rag_pipeline_classic.reranker import search_and_rerank

    q = "How much did Google grow?"
    chunks = search_and_rerank(q, top_k=5, top_n=3)
    print(build_context_block(chunks), "\n")
    print(generate_answer(q, chunks))
