import shutil
from pathlib import Path
from fastapi import FastAPI,HTTPException,UploadFile,File
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List,Optional
from rag_pipeline_classic.config import FTA_TITLE,FTA_DESC,FTA_VERSION
from rag_pipeline_classic.ingestion import ingest_document
from rag_pipeline_classic.embedding import upsert_chunks, list_documents
from rag_pipeline_classic.retrieval import search
from rag_pipeline_classic.reranker import search_and_rerank
from rag_pipeline_classic.generation import generate_answer

#Writing Fast API code

app = FastAPI(
    title=FTA_TITLE,
    description=FTA_DESC,
    version=FTA_VERSION
)

#create Request and Respose Models

class IngestRequest(BaseModel):
    file_path:str

class IngestResponse(BaseModel):
    file:str
    chunks:int
    message:str

class DocumentInfo(BaseModel):
    source:str
    chunks:int

class ChatRequest(BaseModel):
    question:str
    use_reranker: bool = True
    debug:bool=False
    sources: Optional[List[str]] = None  # restrict search to these documents (None/empty = all)

class SourceChunk(BaseModel):
    id:str
    score:float
    source:str
    pages:str
    chunk_text:str
    citation:str

class ChatResponse(BaseModel):
    answer:str
    source: List[SourceChunk]
    retrieved: Optional[List[SourceChunk]] = None
    reranked: Optional[List[SourceChunk]] = None

class GenerateRequest(BaseModel):
    question:str
    top_k: int=10
    top_n:int=5
    use_reranker:bool=True

class GenerateResponse(BaseModel):
    question:str
    answer:str
    sources: List[SourceChunk]
    pipeline:str

class SearchRequest(BaseModel):
    query:str
    top_k:Optional[int]=10
    use_reranker:bool=True


#Add End Points

@app.get("/health")
def health_check():
    """Simple Health Check"""
    return {"status":"ok"}

@app.post("/ingest",response_model=IngestResponse)
def ingest_endpoint(req:IngestRequest):
    """Ingest a document, Extrace Text,chunk,Embed and Uprest to Pinecone"""
    try:
        records = ingest_document(req.file_path)
        upserted = upsert_chunks(records)
        message = ("Document Ingested Successfully" if upserted
                   else "Document already ingested, skipped")
        return IngestResponse(
            file=req.file_path,chunks=len(records),
            message=message
        )
    except FileNotFoundError :
        raise HTTPException(status_code=404,detail="File Not Found")
    except ValueError as e:
        raise HTTPException(status_code=400,detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500,detail=str(e))


# Uploaded files are saved here, next to the other source documents
UPLOAD_DIR = Path(__file__).resolve().parents[2] / "docs"
ALLOWED_EXTENSIONS = {".pdf", ".txt", ".md"}
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB


@app.post("/upload",response_model=IngestResponse)
def upload_endpoint(file: UploadFile = File(...)):
    """Upload a document from the browser, save it to docs/, then ingest it"""
    # basename() strips any directory parts, so a crafted filename can't escape docs/
    name = Path(file.filename or "").name
    ext = Path(name).suffix.lower()
    if not name or ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400,
                            detail=f"Unsupported file type '{ext or name}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}")

    file.file.seek(0, 2)
    size = file.file.tell()
    file.file.seek(0)
    if size == 0:
        raise HTTPException(status_code=400,detail="File is empty")
    if size > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413,detail=f"File is larger than {MAX_UPLOAD_BYTES // (1024*1024)} MB")

    UPLOAD_DIR.mkdir(exist_ok=True)
    dest = UPLOAD_DIR / name
    existed_before = dest.exists()
    try:
        with dest.open("wb") as out:
            shutil.copyfileobj(file.file, out)
    finally:
        file.file.close()

    try:
        result = ingest_endpoint(IngestRequest(file_path=str(dest)))
    except HTTPException as e:
        # Don't leave a broken/unreadable upload behind in docs/
        if not existed_before:
            dest.unlink(missing_ok=True)
        raise HTTPException(status_code=e.status_code, detail=f"Could not ingest '{name}': {e.detail}")
    result.file = name
    return result


@app.get("/documents",response_model=List[DocumentInfo])
def documents_endpoint():
    """List every ingested document with its chunk count"""
    try:
        return [DocumentInfo(source=s,chunks=n) for s,n in sorted(list_documents().items())]
    except Exception as e:
        raise HTTPException(status_code=500,detail=str(e))


@app.post("/chat",response_model=ChatResponse)
def chat_endpoint(req:ChatRequest):
    """Full RAG Pipeline: User Question->Retrieve->Rerank->Generate Answer"""

    try:
        #step1: Fetch Revelant Results
        retrieved_chunks=search(req.question, sources=req.sources)

        #step2 : rerank if enabled
        if req.use_reranker:
            reranked_chunks=search_and_rerank(req.question, sources=req.sources)
            chunks=reranked_chunks
        else:
            chunks=retrieved_chunks

        if not chunks:
            return ChatResponse(
                answer="I could not find any relevant information in the documents",
                source=[]
            )
        #Step3: generate answer with citations
        answer= generate_answer(req.question,chunks)

        def _to_source(c,idx):
            return SourceChunk(
                id=c["id"],
                score=c["score"],
                source=c["source"],
                pages=c.get("pages",""),
                chunk_text=c["chunk_text"] if len(c["chunk_text"])<=300 else c["chunk_text"][:300]+"...",
                citation=f"[{idx}]"
            )
        sources =  [_to_source(c,i) for i,c in enumerate(chunks,1)]

        debug_retrieved=None
        debug_reranked=None

        if req.debug:
            debug_retrieved=[_to_source(c,i) for i,c in enumerate(retrieved_chunks,1)]
            if req.use_reranker:
                debug_reranked=[_to_source(c,i) for i,c in enumerate(reranked_chunks,1)]

        return ChatResponse(
            answer=answer,
            source=sources,
            retrieved=debug_retrieved,
            reranked=debug_reranked
        )
    except ValueError as e:
        raise HTTPException(status_code=400,detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500,detail=str(e))


# Serve the built React UI (frontend/dist, created by `npm run build`) at /ui, and redirect / to it.
# During development use the Vite dev server instead (`npm run dev` in frontend/).
FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if FRONTEND_DIR.is_dir():
    app.mount("/ui", StaticFiles(directory=FRONTEND_DIR, html=True), name="ui")

    @app.get("/", include_in_schema=False)
    def root():
        return RedirectResponse("/ui/")
