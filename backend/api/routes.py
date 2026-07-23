from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from database.db import get_db
from models.pydantic_models import SearchRequest, CandidateSchema, GenerateMessageRequest, SendRequest, StatusResponse
from llm.prompt_parser import PromptParser
from llm.message_generator import MessageGenerator
from services.candidate_search import CandidateSearch
from services.candidate_ranker import CandidateRanker
from workers.tasks import send_linkedin_messages
import uuid

router = APIRouter()

parser = PromptParser()
search_service = CandidateSearch()
ranker = CandidateRanker()
msg_generator = MessageGenerator()

@router.post("/search")
async def search_candidates(request: SearchRequest, db: AsyncSession = Depends(get_db)):
    criteria = parser.extract_requirements(request.prompt)
    found = search_service.search(criteria)
    ranked = ranker.rank(found, criteria)
    
    # In a real app we'd save these candidates to DB if new
    # For POC, we just return them mapped to the schema
    return {
        "criteria": criteria,
        "candidates": ranked
    }

@router.post("/generate")
async def generate_message(request: GenerateMessageRequest):
    message = msg_generator.generate(
        candidate=request.candidate.dict(),
        company=request.company,
        role=request.role
    )
    return {"message": message}

@router.post("/send")
async def send_campaign(request: SendRequest, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    # Validate
    if not request.candidate_ids:
        raise HTTPException(status_code=400, detail="No candidates provided")
    
    candidate_names = [f"Candidate {c_id}" for c_id in request.candidate_ids]
    
    # Dispatch as a BackgroundTask
    background_tasks.add_task(send_linkedin_messages, candidate_names, request.messages)
    
    return {"task_id": str(uuid.uuid4()), "status": "Campaign queued"}

@router.get("/status/{task_id}")
async def get_status(task_id: str):
    # Mocking status since Celery is removed for local simple execution
    return {"task_id": task_id, "status": "COMPLETED", "result": "Messages sent successfully"}
