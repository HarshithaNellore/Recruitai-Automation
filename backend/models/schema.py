from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func
from database.db import Base

class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    company = Column(String, index=True)
    experience = Column(String)
    role = Column(String, index=True)
    location = Column(String)
    status = Column(String, default="active")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Integer, primary_key=True, index=True)
    linkedin_url = Column(String, unique=True, index=True)
    name = Column(String)
    company = Column(String)
    experience = Column(Integer)
    role = Column(String)
    location = Column(String)

class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer)
    campaign_id = Column(Integer)
    message_body = Column(String)
    status = Column(String, default="pending") # pending, approved, sent, failed
    sent_at = Column(DateTime(timezone=True), nullable=True)
