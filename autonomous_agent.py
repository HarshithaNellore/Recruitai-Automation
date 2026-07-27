import sys
import sqlite3
# pyrefly: ignore [missing-import]
from ddgs import DDGS
from app import PromptParser, CandidateRanker, run_automation_campaign, DB_PATH

def generate_message(candidate, role):
    return (
        f"Hi {candidate['name']},\n\n"
        f"I noticed your experience working on systems at {candidate['company']}. "
        f"We're currently hiring for {role} roles and thought your profile would be a great fit.\n\n"
        f"Would you be interested in a short discussion?"
    )

import sys
import requests
import time

def run_autonomous_agent(prompt: str):
    print("===============================================================")
    print("      RecruitAI - Autonomous Agent (Zero-Click Campaign)")
    print("===============================================================\n")
    
    print(f"[AGENT] Received Prompt: '{prompt}'")
    print("[AGENT] Sending request to backend engine...")
    
    try:
        res = requests.post('http://127.0.0.1:5000/api/autonomous', json={"prompt": prompt})
        data = res.json()
        
        candidates = data.get("candidates", [])
        if not candidates:
            print("[AGENT] No exact matching candidates found. Campaign aborted.")
            return
            
        print(f"[AGENT] Auto-Pilot Success! Automatically queued campaign for:")
        for c in candidates:
            print(f" -> {c['name']} (Profile: {c.get('url', 'N/A')})")
            
        print("\n[AGENT] Initiating outbound campaign via Playwright...")
        time.sleep(2)
        print("[AGENT] Check terminal running the server for playwright automation logs.")
        
    except Exception as e:
        print(f"[AGENT] Failed to connect to server: {e}")
        print("Please ensure the Flask server (app.py) is running on port 5000.")
        
    print("\n===============================================================")
    print(" Autonomous Campaign Request Complete!")
    print("===============================================================")

if __name__ == "__main__":
    if len(sys.argv) > 1:
        prompt_input = " ".join(sys.argv[1:])
    else:
        prompt_input = input("Enter recruitment prompt: ")
        
    run_autonomous_agent(prompt_input)
