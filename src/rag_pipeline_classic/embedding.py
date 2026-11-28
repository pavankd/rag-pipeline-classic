#1. create index
#2. Create namespace
#3. upload document
#4. if exists, dont upload
#5. if it doesnt exist , then upload

import time
from typing import List,Dict
from pinecone import Pinecone
from rag_pipeline_classic.config import (PINECONE_API_KEY,
                    PINECONE_INDEX_NAME,
                    PINECONE_NAMESPACE,
                    PINECONE_CLOUD,
                    PINECONE_REGION,
                    PINECONE_EMBEDDING_MODEL)

INDEX_READY_TIMEOUT_SECONDS = 300

_pc = None
_index = None


# step 1: Create a Pinecone client (lazily, so importing this module has no side effects)
def _get_client() -> Pinecone:
    global _pc
    if _pc is None:
        if not PINECONE_API_KEY:
            raise RuntimeError("PINECONE_API_KEY is not set. Add it to your .env file.")
        _pc = Pinecone(api_key=PINECONE_API_KEY)
    return _pc


def _get_or_create_index():
    global _index
    if _index is not None:
        return _index

    pc = _get_client()
    if not pc.has_index(PINECONE_INDEX_NAME):
        print(f"Creating Pinecone index {PINECONE_INDEX_NAME} with integrated Embedding")

        pc.create_index_for_model(
            name=PINECONE_INDEX_NAME,
            cloud=PINECONE_CLOUD,
            region=PINECONE_REGION,
            embed={
                "model":PINECONE_EMBEDDING_MODEL,
                "field_map": {"text":"chunk_text"}
            }
        )
        print("Waiting for index to be ready")
        deadline = time.time() + INDEX_READY_TIMEOUT_SECONDS
        while not pc.describe_index(PINECONE_INDEX_NAME).status.ready:
            if time.time() > deadline:
                raise TimeoutError(f"Index {PINECONE_INDEX_NAME} not ready after {INDEX_READY_TIMEOUT_SECONDS}s")
            time.sleep(1)

        print("Index Created and Ready")
    _index = pc.Index(PINECONE_INDEX_NAME)
    return _index


# check already file is ingested or not.
# Chunk IDs follow "<source>::chunk-<n>", so we look up the LAST chunk by ID:
# if it exists, the previous ingestion of this file completed.
def is_file_ingested(last_chunk_id:str)-> bool:
    index = _get_or_create_index()
    response = index.fetch(ids=[last_chunk_id], namespace=PINECONE_NAMESPACE)
    return last_chunk_id in response.vectors


def list_documents() -> Dict[str, int]:
    """Return {source_filename: chunk_count} for every document in the namespace.

    Chunk IDs look like "<source>::chunk-<n>", so we page through the IDs and group them.
    """
    index = _get_or_create_index()
    counts: Dict[str, int] = {}
    for page in index.list(namespace=PINECONE_NAMESPACE):
        for item in page.vectors:
            source = item.id.rsplit("::", 1)[0]
            counts[source] = counts.get(source, 0) + 1
    return counts


def upsert_chunks(records:List[Dict],batch_size:int=96)-> int:
    if not records:
        return 0

    sources = {rec["source"] for rec in records}
    if len(sources) != 1:
        raise ValueError(f"upsert_chunks expects records from a single source, got: {sorted(sources)}")
    source = sources.pop()

    if is_file_ingested(records[-1]["id"]):
        print(f"{source} already exists in the Index. Skipping Ingestion")
        return 0

    index = _get_or_create_index()
    total=0

    for i in range(0,len(records),batch_size):
        batch = records[i:i+batch_size]

        pinecone_records = []
        for rec in batch:
            pinecone_records.append(
                {
                    "_id":rec["id"],
                    "chunk_text": rec["chunk_text"],
                    "source": rec["source"],
                    "pages": rec.get("pages",""),
                })
        index.upsert_records(namespace=PINECONE_NAMESPACE, records=pinecone_records)
        total+=len(pinecone_records)
    print(f"Upserted {total} records into {PINECONE_INDEX_NAME}")
    return total

if __name__ == "__main__":
    test_records=[
        {"id":"test::chunk-0","chunk_text":"Google showed a growth of 26 percentage in last 3 months", "source":"test_pdf"},
        {"id":"test::chunk-1","chunk_text":"Apple showed a growth of 10 percentage in last 3 months", "source":"test_pdf"}
    ]
    count = upsert_chunks(test_records)
    print(count)
