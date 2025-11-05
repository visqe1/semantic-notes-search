import joblib
from io import BytesIO
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sentence_transformers import SentenceTransformer
from app.models import Chunk, ModelState, Document

# load sentence transformer once
_semantic_model = None

def get_semantic_model():
    global _semantic_model
    if _semantic_model is None:
        _semantic_model = SentenceTransformer('all-MiniLM-L6-v2')
    return _semantic_model


def load_tfidf(db):
    state = db.query(ModelState).first()
    if state and state.vectorizer_data:
        return joblib.load(BytesIO(state.vectorizer_data))
    return None


def save_tfidf(db, vectorizer):
    buf = BytesIO()
    joblib.dump(vectorizer, buf)
    buf.seek(0)
    
    state = db.query(ModelState).first()
    if state:
        state.vectorizer_data = buf.read()
    else:
        db.add(ModelState(vectorizer_data=buf.read()))
    db.commit()


def sparse_to_dict(vec):
    coo = vec.tocoo()
    return {"indices": coo.col.tolist(), "values": coo.data.tolist()}


def dict_to_dense(d, size):
    v = np.zeros(size)
    for i, val in zip(d["indices"], d["values"]):
        if i < size:
            v[i] = val
    return v


def retrain_all(db):
    chunks = db.query(Chunk).all()
    if not chunks:
        return
    
    texts = [c.chunk_text for c in chunks]
    
    # TF-IDF
    tfidf = TfidfVectorizer(max_features=5000, stop_words='english', ngram_range=(1, 2))
    tfidf_matrix = tfidf.fit_transform(texts)
    
    # Semantic
    model = get_semantic_model()
    embeddings = model.encode(texts, show_progress_bar=False)
    
    for i, chunk in enumerate(chunks):
        chunk.vector_tfidf = sparse_to_dict(tfidf_matrix[i])
        chunk.vector_semantic = embeddings[i].tolist()
    
    db.commit()
    save_tfidf(db, tfidf)


def search_chunks(db, query, limit=10, filetype=None, tag=None, mode="semantic"):
    q = db.query(Chunk).join(Chunk.document)
    if filetype:
        q = q.filter(Document.filetype == filetype)
    
    chunks = q.all()
    if tag:
        chunks = [c for c in chunks if tag in (c.document.tags or [])]
    
    if not chunks:
        return []
    
    if mode == "tfidf":
        return search_tfidf(db, query, chunks, limit)
    else:
        return search_semantic(query, chunks, limit)


def search_tfidf(db, query, chunks, limit):
    vectorizer = load_tfidf(db)
    if not vectorizer:
        return []
    
    query_vec = vectorizer.transform([query]).toarray()[0]
    vocab_size = len(vectorizer.vocabulary_)
    
    results = []
    for chunk in chunks:
        if not chunk.vector_tfidf:
            continue
        vec = dict_to_dense(chunk.vector_tfidf, vocab_size)
        score = cosine_similarity([query_vec], [vec])[0][0]
        if score > 0:
            results.append(make_result(chunk, score))
    
    results.sort(key=lambda x: x["score"], reverse=True)
    return results[:limit]


def search_semantic(query, chunks, limit):
    model = get_semantic_model()
    query_vec = model.encode([query])[0]
    
    results = []
    for chunk in chunks:
        if not chunk.vector_semantic:
            continue
        vec = np.array(chunk.vector_semantic)
        score = cosine_similarity([query_vec], [vec])[0][0]
        if score > 0:
            results.append(make_result(chunk, score))
    
    results.sort(key=lambda x: x["score"], reverse=True)
    return results[:limit]


def make_result(chunk, score):
    return {
        "chunk_id": chunk.id,
        "document_id": chunk.document_id,
        "filename": chunk.document.filename,
        "filetype": chunk.document.filetype,
        "tags": chunk.document.tags or [],
        "chunk_index": chunk.chunk_index,
        "snippet": chunk.chunk_text[:300] + "..." if len(chunk.chunk_text) > 300 else chunk.chunk_text,
        "full_text": chunk.chunk_text,
        "score": round(float(score), 4)
    }
