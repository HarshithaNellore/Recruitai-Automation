import os
import sqlite3
import threading
import time
import json
import uuid
import re
import requests
from flask import Flask, request, jsonify, send_from_directory, redirect
from ddgs import DDGS
from dotenv import load_dotenv, dotenv_values

load_dotenv(override=True)

app = Flask(__name__, static_folder='backend/static')

# --- Database Setup (SQLite) ---
DB_PATH = "recruitai.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS candidates 
                 (id INTEGER PRIMARY KEY, name TEXT, role TEXT, experience INTEGER, company TEXT, location TEXT, linkedin_url TEXT)''')
    c.execute('''CREATE TABLE IF NOT EXISTS messages 
                 (id INTEGER PRIMARY KEY, candidate_id INTEGER, message_body TEXT, status TEXT, sent_at TEXT)''')
    
    c.execute("SELECT COUNT(*) FROM candidates")
    if c.fetchone()[0] == 0:
        mock_data = [
            ("John", "Java Developer", 3, "Amazon", "Bangalore", "https://linkedin.com/in/john"),
            ("Sarah", "Software Engineer", 4, "Amazon", "Hyderabad", "https://linkedin.com/in/sarah"),
            ("David", "Backend Engineer", 2, "Google", "Bangalore", "https://linkedin.com/in/david"),
            ("Rahul", "Senior Java Dev", 5, "Amazon", "Pune", "https://linkedin.com/in/rahul"),
            ("Priya", "Java Developer", 1, "TCS", "Mumbai", "https://linkedin.com/in/priya"),
            ("Ananya", "Frontend Engineer", 3, "Microsoft", "Pune", "https://linkedin.com/in/ananya"),
            ("Raj", "Software Engineer", 2, "Any", "Delhi", "https://linkedin.com/in/raj")
        ]
        c.executemany("INSERT INTO candidates (name, role, experience, company, location, linkedin_url) VALUES (?, ?, ?, ?, ?, ?)", mock_data)
        conn.commit()
    conn.close()

init_db()

# =============================================================================
# SEMANTIC ROLE FAMILIES
# Maps a canonical role to all acceptable title variations.
# When a user searches for "AI Engineer", any candidate whose current title
# contains one of the synonyms is considered a role match.
# =============================================================================
ROLE_FAMILIES = {
    "ai engineer": ["ai engineer", "artificial intelligence engineer", "machine learning engineer", "ml engineer", "applied ai", "llm engineer", "generative ai engineer", "ai research engineer", "deep learning engineer", "ai/ml engineer", "nlp engineer", "computer vision engineer"],
    "data scientist": ["data scientist", "applied scientist", "research scientist", "data science", "ml scientist", "machine learning scientist"],
    "software engineer": ["software engineer", "software developer", "sde", "software development engineer"],
    "backend developer": ["backend developer", "backend engineer", "back-end developer", "back-end engineer", "server-side engineer", "api developer"],
    "frontend developer": ["frontend developer", "frontend engineer", "front-end developer", "front-end engineer", "ui developer", "ui engineer"],
    "frontend engineer": ["frontend engineer", "frontend developer", "front-end engineer", "front-end developer", "ui engineer", "ui developer"],
    "backend engineer": ["backend engineer", "backend developer", "back-end engineer", "back-end developer", "server-side engineer", "api developer"],
    "full stack": ["full stack", "fullstack", "full-stack developer", "full-stack engineer", "full stack developer", "full stack engineer"],
    "devops engineer": ["devops engineer", "devops", "site reliability engineer", "sre", "platform engineer", "infrastructure engineer", "cloud engineer"],
    "data engineer": ["data engineer", "data infrastructure engineer", "etl developer", "big data engineer", "data platform engineer"],
    "product manager": ["product manager", "product lead", "product owner", "pm", "group product manager"],
    "java developer": ["java developer", "java engineer", "java programmer", "j2ee developer", "spring developer"],
    "react developer": ["react developer", "react engineer", "react.js developer", "reactjs developer", "react frontend"],
    "python developer": ["python developer", "python engineer", "python programmer", "django developer", "flask developer"],
    "mobile developer": ["mobile developer", "mobile engineer", "ios developer", "android developer", "flutter developer", "react native developer"],
    "qa engineer": ["qa engineer", "quality assurance engineer", "test engineer", "sdet", "automation engineer", "quality engineer"],
    "cloud engineer": ["cloud engineer", "cloud architect", "aws engineer", "azure engineer", "gcp engineer", "cloud infrastructure engineer"],
}

# =============================================================================
# SERVICES
# =============================================================================

class PromptParser:
    """
    Extracts structured search constraints from a natural language prompt.
    Returns: role, company, min_exp, max_exp, skills, search_term, role_family
    """
    def extract_requirements(self, prompt: str) -> dict:
        prompt_lower = prompt.lower().strip()
        
        # --- 1. Extract Company ---
        company = "Any"
        # Pattern: "at Google", "from Microsoft", "for Amazon"
        company_match = re.search(r'\b(?:from|at|for)\s+([A-Za-z0-9]+(?:[\s\'-][A-Za-z0-9]+)*)', prompt, re.IGNORECASE)
        if company_match:
            raw_company = company_match.group(1).strip()
            # Exclude common filler words that get caught by the regex
            filler = {"any", "a", "the", "an", "least", "most", "all", "companies", "company"}
            if raw_company.lower() not in filler:
                company = raw_company.title()
        
        # Fallback: scan for known company names anywhere in the prompt
        if company == "Any":
            known_companies = ["amazon", "google", "microsoft", "tcs", "apple", "netflix", "meta", "facebook", "uber", "tesla", "infosys", "wipro", "ibm", "oracle", "salesforce", "adobe", "spotify", "airbnb", "stripe", "nvidia"]
            for c in known_companies:
                if c in prompt_lower:
                    company = c.title()
                    break
        
        # --- 2. Extract Role ---
        # Try to match the longest known role family first
        role = None
        matched_family = None
        
        # Sort families by length (longest first) to match "ai/ml engineer" before "engineer"
        for family_key in sorted(ROLE_FAMILIES.keys(), key=len, reverse=True):
            for synonym in ROLE_FAMILIES[family_key]:
                if synonym in prompt_lower:
                    role = family_key.title()
                    matched_family = family_key
                    break
            if role:
                break
        
        # If no family matched, use the raw role from the prompt
        if not role:
            # Try to extract: "<role> at/from/for <company>" or "<role> with"
            role_match = re.search(r'^(?:find|search|looking for|need|hire|get|recruit)?\s*(.+?)(?:\s+(?:at|from|for|with)\s+)', prompt, re.IGNORECASE)
            if role_match:
                role = role_match.group(1).strip().title()
            else:
                # Fallback: use the whole prompt minus experience/company as the role
                cleaned = re.sub(r'\d+[\+\-]?\s*(?:years?|yrs?)', '', prompt_lower)
                cleaned = re.sub(r'\b(?:at|from|for)\s+\w+', '', cleaned)
                cleaned = re.sub(r'\b(?:find|search|looking for|need|hire|get|recruit)\b', '', cleaned)
                role = cleaned.strip().title() or "Software Engineer"
        
        # Build the role family for filtering
        role_family = []
        if matched_family:
            role_family = ROLE_FAMILIES[matched_family]
        else:
            # Create a minimal family from the raw role
            role_lower = role.lower()
            role_family = [role_lower]
            # Add common variations
            if "developer" in role_lower:
                role_family.append(role_lower.replace("developer", "engineer"))
            elif "engineer" in role_lower:
                role_family.append(role_lower.replace("engineer", "developer"))
        
        # --- 3. Extract Experience ---
        min_exp = 0
        max_exp = 99
        
        # "8+ years" or "8 years"
        exp_plus = re.search(r'(\d+)\+\s*(?:years?|yrs?)', prompt_lower)
        if exp_plus:
            min_exp = int(exp_plus.group(1))
            max_exp = 99
        else:
            # "5-8 years"
            exp_range = re.search(r'(\d+)\s*[-–]\s*(\d+)\s*(?:years?|yrs?)', prompt_lower)
            if exp_range:
                min_exp = int(exp_range.group(1))
                max_exp = int(exp_range.group(2))
            else:
                # "3 years" (treat as minimum)
                exp_single = re.search(r'(\d+)\s*(?:years?|yrs?)', prompt_lower)
                if exp_single:
                    min_exp = int(exp_single.group(1))
                    max_exp = 99
        
        # Seniority keywords
        if "junior" in prompt_lower or "entry" in prompt_lower:
            if min_exp == 0 and max_exp == 99:
                min_exp = 0
                max_exp = 3
        elif "senior" in prompt_lower:
            if min_exp == 0:
                min_exp = 5
        elif "lead" in prompt_lower or "principal" in prompt_lower:
            if min_exp == 0:
                min_exp = 8
        
        # --- 4. Extract Skills ---
        skills = []
        skills_match = re.search(r'(?:skills?|knowing|proficient in|experience with|experienced in)\s*[:\-]?\s*(.+?)(?:\.|$)', prompt_lower)
        if skills_match:
            raw_skills = skills_match.group(1)
            skills = [s.strip() for s in re.split(r'[,;&]|\band\b', raw_skills) if s.strip()]
        
        # --- 5. Build search term for DuckDuckGo ---
        search_term = f"{role}"
        if company != "Any":
            search_term += f" {company}"
        
        # Add seniority hint to search term for better DDGS results
        if min_exp >= 8:
            if not any(kw in role.lower() for kw in ["senior", "lead", "principal", "staff", "director", "head"]):
                search_term = f"Senior {search_term}"
        elif min_exp >= 5:
            if not any(kw in role.lower() for kw in ["senior", "lead", "principal", "staff"]):
                search_term = f"Senior {search_term}"
        
        return {
            "search_term": search_term,
            "role": role,
            "role_family": role_family,
            "company": company,
            "min_exp": min_exp,
            "max_exp": max_exp,
            "skills": skills,
            "experience_display": self._format_exp(min_exp, max_exp),
        }
    
    def _format_exp(self, min_exp, max_exp):
        if min_exp == 0 and max_exp == 99:
            return "Any"
        elif max_exp == 99:
            return f"{min_exp}+ years"
        elif min_exp == 0:
            return f"0–{max_exp} years"
        else:
            return f"{min_exp}–{max_exp} years"


class CandidateRanker:
    """
    Two-phase ranking engine:
    Phase 1 — Mandatory filtering (hard reject)
    Phase 2 — Weighted scoring with explanation
    """

    # --- Phase 1: Mandatory Filters ---
    def _is_valid_profile_url(self, url):
        """Reject non-person LinkedIn pages."""
        if not url:
            return False
        bad_patterns = ["/company/", "/jobs/", "/dir/", "/posts/", "/pulse/", "/groups/", "/school/", "/learning/"]
        return not any(p in url for p in bad_patterns)
    
    def _is_person_name(self, name, company):
        """Reject entries where 'name' is actually a company/page name."""
        if not name or len(name.strip()) < 2:
            return False
        name_lower = name.lower().strip()
        # If the name IS the company name, it's a company page
        if company.lower() != "any" and company.lower() != "unknown":
            if company.lower() in name_lower or name_lower in company.lower():
                return False
        # Reject names with obvious page indicators
        page_indicators = ["linkedin", "jobs", "hiring", "careers", "company", "page", "group", "top ", " profiles", "people named"]
        return not any(ind in name_lower for ind in page_indicators)
    
    def _role_matches(self, candidate_role, role_family):
        """Check if candidate's current role belongs to the required role family."""
        if not candidate_role:
            return False
        role_lower = candidate_role.lower().strip()
        for synonym in role_family:
            if synonym in role_lower or role_lower in synonym:
                return True
        return False
    
    def _company_matches(self, candidate_company, required_company):
        """Strict: candidate's CURRENT company must match."""
        if required_company.lower() == "any":
            return True
        if not candidate_company or candidate_company.lower() == "unknown":
            return False
        return required_company.lower() in candidate_company.lower()
    
    # --- Phase 2: Weighted Scoring ---
    def _score_role(self, candidate_role, criteria):
        """Score 0–35 based on role match quality."""
        if not candidate_role:
            return 0, "✗ Role: Unknown"
        
        role_lower = candidate_role.lower()
        req_role = criteria["role"].lower()
        role_family = criteria["role_family"]
        
        # Exact match
        if req_role in role_lower or role_lower in req_role:
            return 35, f"✓ Role: {candidate_role} (exact match)"
        
        # Family match
        for synonym in role_family:
            if synonym in role_lower or role_lower in synonym:
                return 28, f"✓ Role: {candidate_role} (related role)"
        
        # Partial keyword overlap
        req_words = set(req_role.split())
        role_words = set(role_lower.split())
        overlap = req_words & role_words
        if overlap:
            score = int(15 * len(overlap) / len(req_words))
            return score, f"△ Role: {candidate_role} (partial match)"
        
        return 0, f"✗ Role: {candidate_role} (no match)"
    
    def _score_company(self, candidate_company, criteria):
        """Score 0–25 based on company match."""
        req_company = criteria["company"]
        if req_company.lower() == "any":
            return 25, "✓ Company: Any (no restriction)"
        
        if not candidate_company or candidate_company.lower() == "unknown":
            return 0, f"✗ Company: Unknown (required: {req_company})"
        
        if req_company.lower() in candidate_company.lower():
            return 25, f"✓ Company: {candidate_company}"
        
        return 0, f"✗ Company: {candidate_company} (required: {req_company})"
    
    def _score_experience(self, candidate_exp_text, snippet, criteria):
        """Score 0–15 based on experience match."""
        min_exp = criteria["min_exp"]
        max_exp = criteria["max_exp"]
        
        # Try to parse actual experience from snippet
        found_exp = None
        all_text = (candidate_exp_text or "") + " " + (snippet or "")
        exp_matches = re.findall(r'(\d+)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*(?:experience|exp)?', all_text.lower())
        if exp_matches:
            found_exp = max(int(e) for e in exp_matches)
        
        # Seniority keyword heuristics
        seniority_exp = None
        text_lower = all_text.lower()
        if any(kw in text_lower for kw in ["principal", "distinguished", "fellow", "vp "]):
            seniority_exp = 15
        elif any(kw in text_lower for kw in ["staff", "director"]):
            seniority_exp = 12
        elif any(kw in text_lower for kw in ["lead", "head "]):
            seniority_exp = 10
        elif any(kw in text_lower for kw in ["senior", "sr.", "sr "]):
            seniority_exp = 7
        elif any(kw in text_lower for kw in ["junior", "jr.", "jr ", "intern", "fresher", "trainee", "entry"]):
            seniority_exp = 1
        
        estimated_exp = found_exp or seniority_exp
        
        if estimated_exp is not None:
            if min_exp <= estimated_exp <= max_exp:
                return 15, f"✓ Experience: ~{estimated_exp} years (required: {criteria['experience_display']})"
            elif estimated_exp >= min_exp and max_exp == 99:
                return 15, f"✓ Experience: ~{estimated_exp} years (required: {criteria['experience_display']})"
            elif abs(estimated_exp - min_exp) <= 2:
                return 8, f"△ Experience: ~{estimated_exp} years (required: {criteria['experience_display']})"
            else:
                return 3, f"✗ Experience: ~{estimated_exp} years (required: {criteria['experience_display']})"
        
        # Can't determine experience
        return 7, f"△ Experience: Unknown (required: {criteria['experience_display']})"
    
    def _score_skills(self, snippet, criteria):
        """Score 0–15 based on skills found in snippet."""
        required_skills = criteria.get("skills", [])
        if not required_skills:
            return 15, "✓ Skills: No specific skills required"
        
        text = (snippet or "").lower()
        found = []
        missing = []
        for skill in required_skills:
            if skill.lower() in text:
                found.append(skill)
            else:
                missing.append(skill)
        
        if not missing:
            return 15, f"✓ Skills: {', '.join(found)}"
        elif found:
            score = int(15 * len(found) / len(required_skills))
            reason = f"△ Skills: Found {', '.join(found)}"
            if missing:
                reason += f" | Missing: {', '.join(missing)}"
            return score, reason
        else:
            return 0, f"✗ Skills: Missing {', '.join(missing)}"
    
    def _score_seniority(self, candidate_role, snippet, criteria):
        """Score 0–5 based on seniority alignment."""
        min_exp = criteria["min_exp"]
        all_text = ((candidate_role or "") + " " + (snippet or "")).lower()
        
        has_senior = any(kw in all_text for kw in ["senior", "lead", "staff", "principal", "director", "head", "manager"])
        has_junior = any(kw in all_text for kw in ["junior", "intern", "fresher", "trainee", "entry level"])
        
        if min_exp >= 5 and has_senior:
            return 5, "✓ Seniority: Senior level matches requirement"
        elif min_exp >= 5 and has_junior:
            return 0, "✗ Seniority: Junior level, but senior required"
        elif min_exp <= 2 and has_junior:
            return 5, "✓ Seniority: Entry level matches requirement"
        elif min_exp <= 2 and has_senior:
            return 1, "✗ Seniority: Senior level, but junior required"
        
        return 3, "△ Seniority: Unable to determine"
    
    def _get_confidence_label(self, score):
        """Return human-readable confidence label."""
        if score >= 95:
            return "Excellent Match"
        elif score >= 85:
            return "Strong Match"
        elif score >= 70:
            return "Good Match"
        elif score >= 50:
            return "Partial Match"
        else:
            return "Weak Match"
    
    # --- Main Ranking Pipeline ---
    def rank(self, candidates, criteria):
        """
        Phase 1: Filter out invalid candidates.
        Phase 2: Score and explain remaining candidates.
        """
        filtered = []
        
        for c in candidates:
            # --- MANDATORY FILTERS ---
            url = c.get("linkedin_url", "")
            if not self._is_valid_profile_url(url):
                continue
            
            name = c.get("name", "")
            if not self._is_person_name(name, criteria.get("company", "Any")):
                continue
            
            # Strict role filter
            if not self._role_matches(c.get("role", ""), criteria["role_family"]):
                continue
            
            # Strict company filter
            if not self._company_matches(c.get("company", ""), criteria["company"]):
                continue
            
            # Strict experience filter — reject obvious mismatches
            min_exp = criteria["min_exp"]
            if min_exp >= 5:
                text = ((c.get("role", "") or "") + " " + (c.get("snippet", "") or "")).lower()
                if any(kw in text for kw in ["junior", "fresher", "intern", "trainee", "entry level"]):
                    continue
            
            filtered.append(c)
        
        # --- WEIGHTED SCORING ---
        ranked = []
        for c in filtered:
            match_reasons = []
            
            role_score, role_reason = self._score_role(c.get("role", ""), criteria)
            match_reasons.append(role_reason)
            
            company_score, company_reason = self._score_company(c.get("company", ""), criteria)
            match_reasons.append(company_reason)
            
            exp_score, exp_reason = self._score_experience(
                c.get("role", ""), c.get("snippet", ""), criteria
            )
            match_reasons.append(exp_reason)
            
            skills_score, skills_reason = self._score_skills(c.get("snippet", ""), criteria)
            match_reasons.append(skills_reason)
            
            seniority_score, seniority_reason = self._score_seniority(
                c.get("role", ""), c.get("snippet", ""), criteria
            )
            match_reasons.append(seniority_reason)
            
            total = role_score + company_score + exp_score + skills_score + seniority_score
            # Cap at 95 — reserve 96+ for near-perfect matches only
            total = min(total, 95)
            
            confidence = self._get_confidence_label(total)
            
            c["match_score"] = total
            c["confidence"] = confidence
            c["match_reasons"] = match_reasons
            c["score_breakdown"] = {
                "role": role_score,
                "company": company_score,
                "experience": exp_score,
                "skills": skills_score,
                "seniority": seniority_score,
            }
            
            # Only include candidates with meaningful scores
            if total >= 50:
                ranked.append(c)
        
        ranked.sort(key=lambda x: x["match_score"], reverse=True)
        return ranked


# =============================================================================
# SHARED: Fetch LinkedIn Candidates via DuckDuckGo
# =============================================================================

def fetch_linkedin_candidates(criteria):
    """
    Searches DuckDuckGo for LinkedIn profiles matching the criteria.
    Parses LinkedIn title format: "Name - Current Role - Company | LinkedIn"
    Returns a list of raw candidate dicts.
    """
    query = f"{criteria['search_term']} site:linkedin.com/in"
    
    candidates = []
    try:
        with DDGS() as ddgs:
            results = [r for r in ddgs.text(query, max_results=15)]
        
        for i, r in enumerate(results):
            title = r.get("title", "")
            url = r.get("href", "")
            snippet = r.get("body", "")
            
            # Only consider linkedin.com/in/ URLs (personal profiles)
            if "/in/" not in url:
                continue
            
            # Parse LinkedIn title: "Name - Role - Company | LinkedIn"
            parts = title.split(" - ")
            name = parts[0].strip() if len(parts) > 0 else ""
            
            # Remove "| LinkedIn" suffix from any part
            for idx in range(len(parts)):
                parts[idx] = re.sub(r'\s*\|\s*LinkedIn\s*$', '', parts[idx]).strip()
            
            current_role = parts[1].strip() if len(parts) > 1 else ""
            current_company = parts[2].strip() if len(parts) > 2 else "Unknown"
            
            # Clean up company name (remove extra pipe content)
            current_company = current_company.split("|")[0].strip()
            
            # Extract skills from snippet
            skills_found = []
            common_skills = ["python", "java", "javascript", "typescript", "react", "angular", "vue", "node", "aws", "azure", "gcp", "docker", "kubernetes", "sql", "nosql", "mongodb", "tensorflow", "pytorch", "machine learning", "deep learning", "nlp", "llm", "langchain", "scala", "go", "rust", "c++", "c#", ".net", "spring", "django", "flask", "fastapi", "graphql", "rest api", "microservices"]
            snippet_lower = snippet.lower()
            for skill in common_skills:
                if skill in snippet_lower:
                    skills_found.append(skill.title())
            
            candidates.append({
                "id": i + 100,
                "name": name,
                "role": current_role,
                "company": current_company,
                "linkedin_url": url,
                "location": "—",
                "snippet": snippet,
                "skills": skills_found,
            })
    except Exception as e:
        print(f"[DDGS Error] {e}")
    
    return candidates


def generate_empty_suggestions(criteria):
    """Generate specific suggestions when no candidates match."""
    suggestions = []
    if criteria["company"].lower() != "any":
        suggestions.append(f"Remove the company restriction (currently: {criteria['company']})")
    if criteria["min_exp"] >= 5:
        suggestions.append(f"Lower the experience requirement (currently: {criteria['experience_display']})")
    suggestions.append(f"Try related roles (e.g. similar to {criteria['role']})")
    if criteria.get("skills"):
        suggestions.append("Remove or reduce the skill requirements")
    return suggestions


# =============================================================================
# BACKGROUND TASK
# =============================================================================

def run_automation_campaign(candidate_names, messages):
    env = dotenv_values(".env")
    token = env.get("LINKEDIN_ACCESS_TOKEN") or os.getenv("LINKEDIN_ACCESS_TOKEN")
    print(f"\n[Background Worker] Starting API campaign for {len(candidate_names)} candidates...")
    
    if not token:
        print("[Error] No Access Token found. Please authenticate with LinkedIn first.")
        return
        
    for i, name in enumerate(candidate_names):
        print(f" -> [API] Attempting to message {name}...")
        
        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "X-Restli-Protocol-Version": "2.0.0"
        }
        
        payload = {
            "recipients": [f"urn:li:person:UNKNOWN_URN_FOR_{name.upper()}"],
            "subject": "Opportunities",
            "body": messages[i]
        }
        
        try:
            res = requests.post("https://api.linkedin.com/v2/messages", headers=headers, json=payload)
            if res.status_code == 201:
                print(f"[LOG] Candidate {name} | Status: API SUCCESS")
            else:
                print(f"[LOG] Candidate {name} | API FAILED ({res.status_code}): {res.text}")
        except Exception as e:
            print(f"[LOG] Candidate {name} | Request Error: {e}")
            
        if i < len(candidate_names) - 1:
            print(" -> Waiting 2s before next candidate API call...")
            time.sleep(2)
    print("[Background Worker] API Campaign finished.\n")


# =============================================================================
# ROUTES
# =============================================================================

@app.route("/")
def index():
    return send_from_directory('backend/static', 'index.html')

#to check if the user is logged into LinkedIn.
@app.route("/api/status", methods=["GET"])
def api_status():
    env = dotenv_values(".env")
    token = env.get("LINKEDIN_ACCESS_TOKEN") or os.environ.get("LINKEDIN_ACCESS_TOKEN")
    return jsonify({
        "linkedin_connected": bool(token and token.strip())
    })

@app.route("/api/linkedin/auth", methods=["GET"])
def linkedin_auth():
    env = dotenv_values(".env")
    client_id = env.get("LINKEDIN_CLIENT_ID")
    redirect_uri = env.get("LINKEDIN_REDIRECT_URI")
    auth_url = (
        f"https://www.linkedin.com/oauth/v2/authorization?"
        f"response_type=code&client_id={client_id}&"
        f"redirect_uri={redirect_uri}&scope=openid%20profile%20email"
    )
    res = redirect(auth_url)
    res.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    res.headers["Pragma"] = "no-cache"
    res.headers["Expires"] = "0"
    return res

@app.route("/api/linkedin/callback", methods=["GET"])
def linkedin_callback():
    code = request.args.get("code")
    error = request.args.get("error")
    error_description = request.args.get("error_description")
    
    if error:
        return f"<h3>LinkedIn Error: {error}</h3><p>{error_description}</p>", 400
        
    if not code:
        return "Authorization failed. No code returned.", 400
        
    env = dotenv_values(".env")
    client_id = env.get("LINKEDIN_CLIENT_ID")
    client_secret = env.get("LINKEDIN_CLIENT_SECRET")
    redirect_uri = env.get("LINKEDIN_REDIRECT_URI")
        
    url = "https://www.linkedin.com/oauth/v2/accessToken"
    data = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
        "client_id": client_id,
        "client_secret": client_secret
    }
    
    res = requests.post(url, data=data)
    if res.status_code == 200:
        os.environ["LINKEDIN_ACCESS_TOKEN"] = res.json().get("access_token")
        return """
            <h3>Authentication Successful!</h3>
            <p>Access Token retrieved and securely stored in memory.</p>
            <script>setTimeout(function(){ window.location.href = "/"; }, 3000);</script>
        """
    else:
        return f"Failed to retrieve token: {res.text}", 400


@app.route("/api/search", methods=["POST"])
def search():
    """
    Main search pipeline (Streaming):
    Streams progress updates followed by the final result.
    """
    data = request.json
    prompt = data.get("prompt", "")
    
    def generate():
        # Step 1
        yield json.dumps({"step": 1, "msg": "Understanding your search query..."}) + "\n"
        parser = PromptParser()
        criteria = parser.extract_requirements(prompt)
        time.sleep(0.5) # Slight delay for UI
        
        # Step 2
        yield json.dumps({"step": 2, "msg": "Searching LinkedIn profiles..."}) + "\n"
        raw_candidates = fetch_linkedin_candidates(criteria)
        
        # Step 3
        yield json.dumps({"step": 3, "msg": "Applying role & company filters..."}) + "\n"
        ranker = CandidateRanker()
        time.sleep(0.5)
        
        # Step 4
        yield json.dumps({"step": 4, "msg": "Validating experience & ranking candidates..."}) + "\n"
        ranked = ranker.rank(raw_candidates, criteria)
        
        # Step 5
        yield json.dumps({"step": 5, "msg": "Generating match explanations..."}) + "\n"
        suggestions = []
        if not ranked:
            suggestions = generate_empty_suggestions(criteria)
        time.sleep(0.5)
        
        # Final
        final_result = {
            "criteria": {
                "role": criteria["role"],
                "company": criteria["company"],
                "experience": criteria["experience_display"],
                "min_exp": criteria["min_exp"],
                "max_exp": criteria["max_exp"],
                "skills": criteria.get("skills", []),
            },
            "candidates": ranked,
            "suggestions": suggestions,
            "total_fetched": len(raw_candidates),
            "total_after_filter": len(ranked),
        }
        yield json.dumps({"step": 6, "msg": "Done", "result": final_result}) + "\n"

    from flask import Response
    return Response(generate(), mimetype='application/x-ndjson')


@app.route("/api/generate", methods=["POST"])
def generate():
    data = request.json
    candidate = data["candidate"]
    role = data["role"]
    
    company_name = candidate.get('company', 'Unknown')
    company_context = f"at {company_name}" if company_name != "Unknown" else "at your current company"
    
    message = (
        f"Hi {candidate['name']},\n\n"
        f"I noticed your experience working on systems {company_context}. "
        f"We're currently hiring for {role} roles and thought your profile would be a great fit.\n\n"
        f"Would you be interested in a short discussion?"
    )
    return jsonify({"message": message})


@app.route("/api/send", methods=["POST"])
def send_campaign():
    data = request.json
    candidate_ids = data.get("candidate_ids", [])
    messages = data.get("messages", [])
    
    if not candidate_ids:
        return jsonify({"error": "No candidates provided"}), 400
        
    candidate_names = [f"Candidate {c_id}" for c_id in candidate_ids]
    
    thread = threading.Thread(target=run_automation_campaign, args=(candidate_names, messages))
    thread.daemon = True
    thread.start()
    
    return jsonify({"status": "Campaign started", "count": len(candidate_ids)})


@app.route("/api/autonomous", methods=["POST"])
def autonomous():
    """
    AI Auto-Sourcing pipeline (Streaming)
    """
    data = request.json
    prompt = data.get("prompt", "")
    
    def generate():
        yield json.dumps({"step": 1, "msg": "Understanding your search query..."}) + "\n"
        parser = PromptParser()
        criteria = parser.extract_requirements(prompt)
        time.sleep(0.5)
        
        yield json.dumps({"step": 2, "msg": "Searching LinkedIn profiles..."}) + "\n"
        raw_candidates = fetch_linkedin_candidates(criteria)
        
        yield json.dumps({"step": 3, "msg": "Filtering & Ranking..."}) + "\n"
        ranker = CandidateRanker()
        ranked = ranker.rank(raw_candidates, criteria)
        time.sleep(0.5)
        
        yield json.dumps({"step": 4, "msg": "Auto-generating outreach messages..."}) + "\n"
        approved = ranked[:3]
        candidate_names = []
        messages = []
        candidate_details = []
        
        for c in approved:
            role = criteria["role"]
            company_name = c.get('company', 'Unknown')
            company_context = f"at {company_name}" if company_name != "Unknown" else "at your current company"
            
            msg = (
                f"Hi {c['name']},\n\n"
                f"I noticed your experience working on systems {company_context}. "
                f"We're currently hiring for {role} roles and thought your profile would be a great fit.\n\n"
                f"Would you be interested in a short discussion?"
            )
            candidate_names.append(c["name"])
            candidate_details.append({
                "id": c.get("id"), 
                "name": c.get("name"), 
                "url": c.get("linkedin_url", ""),
                "match_score": c.get("match_score", 0),
                "confidence": c.get("confidence", ""),
                "match_reasons": c.get("match_reasons", []),
                "role": c.get("role", ""),
                "company": c.get("company", ""),
                "skills": c.get("skills", []),
                "location": c.get("location", ""),
                "snippet": c.get("snippet", ""),
                "draft_message": msg
            })
            messages.append(msg)
            
        if candidate_names:
            thread = threading.Thread(target=run_automation_campaign, args=(candidate_names, messages))
            thread.daemon = True
            thread.start()
        
        suggestions = []
        if not candidate_details:
            suggestions = generate_empty_suggestions(criteria)
            
        final_result = {
            "status": "Autonomous campaign started",
            "criteria": {
                "role": criteria["role"],
                "company": criteria["company"],
                "experience": criteria["experience_display"],
                "skills": criteria.get("skills", []),
            },
            "candidates": candidate_details,
            "suggestions": suggestions,
        }
        
        yield json.dumps({"step": 5, "msg": "Done", "result": final_result}) + "\n"

    from flask import Response
    return Response(generate(), mimetype='application/x-ndjson')


if __name__ == "__main__":
    print("===============================================================")
    print(" RecruitAI Server is starting...")
    print(" Open http://127.0.0.1:5000 in your browser to view the Dashboard")
    print("===============================================================")
    app.run(host="127.0.0.1", port=5000, debug=True)
