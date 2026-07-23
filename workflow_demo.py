import time
import json
import random

# --- 1. Prompt Parser (Mock LLM) ---
class PromptParser:
    def extract_requirements(self, prompt: str) -> dict:
        print("\n[Module 1: Prompt Parser]")
        print(f"Analyzing prompt: '{prompt}'")
        time.sleep(1) # Simulate LLM processing
        
        # Simple extraction logic to make it feel real-time
        prompt_lower = prompt.lower()
        
        company = "Any"
        if "amazon" in prompt_lower: company = "Amazon"
        elif "google" in prompt_lower: company = "Google"
        elif "tcs" in prompt_lower: company = "TCS"
        elif "microsoft" in prompt_lower: company = "Microsoft"
        
        role = "Software Engineer"
        if "java" in prompt_lower: role = "Java Developer"
        elif "backend" in prompt_lower: role = "Backend Engineer"
        elif "frontend" in prompt_lower: role = "Frontend Engineer"
        
        import re
        exp_match = re.search(r'(\d+)\s*-\s*(\d+)', prompt)
        experience = exp_match.group(0) if exp_match else "1-5"

        parsed_data = {
            "company": company,
            "experience": experience,
            "role": role,
            "location": "India"
        }
        print(f"Extracted Requirements: {json.dumps(parsed_data, indent=2)}")
        return parsed_data

# --- Mock Database ---
MOCK_CANDIDATES_DB = [
    {"id": 1, "name": "John", "role": "Java Developer", "experience": 3, "company": "Amazon", "location": "Bangalore"},
    {"id": 2, "name": "Sarah", "role": "Software Engineer", "experience": 4, "company": "Amazon", "location": "Hyderabad"},
    {"id": 3, "name": "David", "role": "Backend Engineer", "experience": 2, "company": "Google", "location": "Bangalore"},
    {"id": 4, "name": "Rahul", "role": "Senior Java Dev", "experience": 5, "company": "Amazon", "location": "Pune"},
    {"id": 5, "name": "Priya", "role": "Java Developer", "experience": 1, "company": "TCS", "location": "Mumbai"},
    {"id": 6, "name": "Ananya", "role": "Frontend Engineer", "experience": 3, "company": "Microsoft", "location": "Pune"},
    {"id": 7, "name": "Raj", "role": "Software Engineer", "experience": 2, "company": "Any", "location": "Delhi"},
]

# --- 2. Candidate Search ---
class CandidateSearch:
    def search(self, criteria: dict) -> list:
        print("\n[Module 2: Candidate Search Service]")
        print("Searching database for candidates matching criteria...")
        time.sleep(1)
        results = []
        for c in MOCK_CANDIDATES_DB:
            # Simple mock filtering
            role_match = criteria["role"].lower() in c["role"].lower() or "software" in c["role"].lower()
            company_match = (criteria["company"] == "Any" or c["company"] == criteria["company"])
            if company_match or role_match:
                results.append(c)
        print(f"Found {len(results)} potential candidates.")
        return results

# --- 3. Candidate Ranker ---
class CandidateRanker:
    def rank(self, candidates: list, criteria: dict) -> list:
        print("\n[Module 3: Candidate Ranker]")
        print("Scoring candidates based on relevance (Experience, Skills, Location)...")
        time.sleep(1)
        ranked = []
        for c in candidates:
            score = 70 # Base score
            if c["company"] == criteria["company"]:
                score += 15
            if str(c["experience"]) in criteria["experience"] or (c["experience"] >= 3 and c["experience"] <= 5):
                score += 10
            if "Java" in c["role"]:
                score += 5
            
            c["match_score"] = min(score, 99)
            ranked.append(c)
        
        # Sort by score descending
        ranked.sort(key=lambda x: x["match_score"], reverse=True)
        
        print("\n--- Ranked Candidates ---")
        for c in ranked:
            print(f"{c['name']:<10} | {c['role']:<18} | {c['experience']} Yrs | Score: {c['match_score']}%")
            
        return ranked

# --- 4. Message Generator (Mock LLM) ---
class MessageGenerator:
    def generate(self, candidate: dict) -> str:
        # Simulate LLM generating a personalized message
        message = (
            f"Hi {candidate['name']},\n\n"
            f"I noticed your experience working on backend systems at {candidate['company']}. "
            f"We're currently hiring for {candidate['role']} roles and thought your profile would be a great fit.\n\n"
            f"Would you be interested in a short discussion?"
        )
        candidate['draft_message'] = message
        return message

# --- 5. Approval Workflow ---
class ApprovalWorkflow:
    def get_approval(self, candidates: list) -> list:
        print("\n[Module 5: Approval Workflow]")
        approved = []
        for c in candidates[:3]: # Let's just process the top 3 for the demo
            print(f"\n--- Reviewing Candidate: {c['name']} ---")
            print(f"Message Preview:\n{c['draft_message']}")
            print("-" * 40)
            
            choice = input("Action: Approve this candidate? (y/n) [default: y]: ").strip().lower()
            if choice == 'n':
                print(f"Candidate {c['name']} skipped. [SKIPPED]")
            else:
                print(f"Candidate {c['name']} approved. [OK]")
                approved.append(c)
            
        return approved

# --- 6. Automation Engine (Mock Playwright/Selenium) ---
class AutomationEngine:
    def run_campaign(self, approved_candidates: list):
        print("\n[Module 6 & 7: LinkedIn Automation Service & Logs]")
        print("Starting asynchronous messaging queue...")
        for i, c in enumerate(approved_candidates):
            print(f"\nTask {i+1}: Processing {c['name']}...")
            time.sleep(0.5)
            print(" -> [Playwright] Opening LinkedIn Profile...")
            time.sleep(1)
            print(" -> [Playwright] Clicking 'Message' button...")
            time.sleep(1)
            print(" -> [Playwright] Pasting personalized message...")
            time.sleep(0.5)
            print(" -> [Playwright] Clicking 'Send'...")
            
            # Log success
            status = "SUCCESS"
            print(f"[LOG] Candidate: {c['name']} | Status: {status} | Time: {time.strftime('%H:%M:%S')}")
            
            if i < len(approved_candidates) - 1:
                delay = random.randint(2, 4)
                print(f" -> Waiting {delay} seconds before next candidate (to mimic human behavior)...")
                time.sleep(delay)

def main():
    print("===============================================================")
    print("          RecruitAI - System Workflow Demonstration")
    print("===============================================================\n")
    
    # Recruiter Input
    print("Enter recruitment prompt (e.g., 'We need 3-5 year Java Developers from Amazon.')")
    prompt = input("> ")
    if not prompt.strip():
        prompt = "We need 3-5 year Java Developers from Amazon."
        print(f"Using default prompt: {prompt}")
        
    input("\nPress Enter to [Generate Candidates]...")
    
    # 1. Parse Prompt
    parser = PromptParser()
    criteria = parser.extract_requirements(prompt)
    
    # 2. Search Candidates
    search_service = CandidateSearch()
    found_candidates = search_service.search(criteria)
    
    if not found_candidates:
        print("No candidates found for this criteria.")
        return
        
    # 3. Rank Candidates
    ranker = CandidateRanker()
    ranked_candidates = ranker.rank(found_candidates, criteria)
    
    input("\nPress Enter to [Generate Messages & Review]...")
    
    # 4. Generate Messages
    print("\n[Module 4: Message Generator]")
    print("Generating personalized LLM messages for top candidates...")
    generator = MessageGenerator()
    for c in ranked_candidates:
        generator.generate(c)
    time.sleep(1)
    
    # 5. Review & Approve
    approval = ApprovalWorkflow()
    approved_candidates = approval.get_approval(ranked_candidates)
    
    if not approved_candidates:
        print("\nNo candidates were approved. Campaign aborted.")
        return
        
    input(f"\nPress Enter to [Send to {len(approved_candidates)} Candidates]...")
    
    # 6. Execute Campaign
    automation = AutomationEngine()
    automation.run_campaign(approved_candidates)
    
    print("\n===============================================================")
    print("Campaign Complete! All approved messages have been queued/sent.")
    print("===============================================================")

if __name__ == "__main__":
    main()
