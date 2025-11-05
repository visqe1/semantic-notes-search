from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, LargeBinary
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True)
    filename = Column(String(255), nullable=False)
    filetype = Column(String(10), nullable=False)
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    tags = Column(JSONB, default=list)
    full_text = Column(Text, nullable=False)

    chunks = relationship("Chunk", back_populates="document", cascade="all, delete-orphan")


class Chunk(Base):
    __tablename__ = "chunks"

    id = Column(Integer, primary_key=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    chunk_index = Column(Integer, nullable=False)
    chunk_text = Column(Text, nullable=False)
    vector_tfidf = Column(JSONB, nullable=True)  # sparse: {"indices": [], "values": []}
    vector_semantic = Column(JSONB, nullable=True)  # dense: [0.1, 0.2, ...]

    document = relationship("Document", back_populates="chunks")


class ModelState(Base):
    __tablename__ = "model_state"

    id = Column(Integer, primary_key=True)
    vectorizer_data = Column(LargeBinary, nullable=True)  # pickled tfidf vectorizer
