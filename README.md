# Semantic Notes Search

Search through your PDFs and Markdown files. Supports two modes:
- **Semantic**: Uses sentence-transformers (all-MiniLM-L6-v2) to understand meaning
- **TF-IDF**: Classic term-frequency matching for exact words

## Features

- Upload and index PDF/Markdown files
- Two search modes: semantic embeddings or TF-IDF
- Store vectors in PostgreSQL (JSONB)
- React frontend with filters and keyboard nav
- Local caching of results

## Tech Stack

- **Backend**: Python, FastAPI, SQLAlchemy, scikit-learn, sentence-transformers
- **Frontend**: React, TypeScript, Vite
- **Database**: PostgreSQL

## Getting Started

```bash
# start backend + db
docker-compose up --build

# in another terminal
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## How it works

- **Semantic mode**: Encodes text with sentence-transformers, stores 384-dim vectors, cosine similarity
- **TF-IDF mode**: Bag-of-words with term weighting, sparse vectors, exact word matching

First upload might be slow (downloads the model ~90MB).
