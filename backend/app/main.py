from fastapi import FastAPI, UploadFile, File, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.database import get_db, engine, Base
from app.models import Document, Chunk
from app.text_processing import extract_pdf, chunk_text, clean_text
from app.vectorizer import retrain_all, search_chunks

Base.metadata.create_all(bind=engine)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"status": "ok"}


@app.post("/upload")
def upload(file: UploadFile = File(...), tags: str = "", db: Session = Depends(get_db)):
    if not file.filename:
        raise HTTPException(400, "no filename")
    
    ext = file.filename.rsplit(".", 1)[-1].lower()
    if ext not in ("pdf", "md"):
        raise HTTPException(400, "only pdf and md supported")
    
    content = file.file.read()
    
    if ext == "pdf":
        text = extract_pdf(content)
    else:
        text = content.decode("utf-8", errors="ignore")
    
    text = clean_text(text)
    if not text:
        raise HTTPException(400, "couldn't extract text")
    
    tag_list = [t.strip() for t in tags.split(",") if t.strip()]
    
    doc = Document(filename=file.filename, filetype=ext, tags=tag_list, full_text=text)
    db.add(doc)
    db.flush()
    
    chunks = chunk_text(text)
    for i, c in enumerate(chunks):
        db.add(Chunk(document_id=doc.id, chunk_index=i, chunk_text=c))
    
    db.commit()
    retrain_all(db)
    
    return {"id": doc.id, "filename": doc.filename, "num_chunks": len(chunks)}


@app.get("/search")
def search(q: str, limit: int = 10, filetype: str = None, tag: str = None, mode: str = "semantic", db: Session = Depends(get_db)):
    if mode not in ("tfidf", "semantic"):
        raise HTTPException(400, "mode must be 'tfidf' or 'semantic'")
    
    results = search_chunks(db, q, limit=limit, filetype=filetype, tag=tag, mode=mode)
    return {"query": q, "mode": mode, "results": results}


@app.delete("/documents/{doc_id}")
def delete_doc(doc_id: int, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(404, "not found")
    
    db.delete(doc)
    db.commit()
    retrain_all(db)
    
    return {"deleted": doc_id}


@app.get("/documents")
def list_docs(db: Session = Depends(get_db)):
    docs = db.query(Document).order_by(Document.uploaded_at.desc()).all()
    return [{"id": d.id, "filename": d.filename, "filetype": d.filetype, "tags": d.tags or []} for d in docs]
