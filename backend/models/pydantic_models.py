from pydantic import BaseModel
from typing import List, Optional

class SearchRequest(BaseModel):
    prompt: str

class CandidateSchema(BaseModel):
    id: int
    name: str
    company: str
    role: str
    experience: int
    location: str
    linkedin_url: str
    match_score: Optional[int] = None

class GenerateMessageRequest(BaseModel):
    candidate: CandidateSchema
    company: str
    role: str
    experience: str

class SendRequest(BaseModel):
    candidate_ids: List[int]
    messages: List[str]

class StatusResponse(BaseModel):
    campaign_id: int
    status: str
