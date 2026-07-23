MOCK_CANDIDATES_DB = [
    {"id": 1, "name": "John", "role": "Java Developer", "experience": 3, "company": "Amazon", "location": "Bangalore", "linkedin_url": "https://linkedin.com/in/john"},
    {"id": 2, "name": "Sarah", "role": "Software Engineer", "experience": 4, "company": "Amazon", "location": "Hyderabad", "linkedin_url": "https://linkedin.com/in/sarah"},
    {"id": 3, "name": "David", "role": "Backend Engineer", "experience": 2, "company": "Google", "location": "Bangalore", "linkedin_url": "https://linkedin.com/in/david"},
    {"id": 4, "name": "Rahul", "role": "Senior Java Dev", "experience": 5, "company": "Amazon", "location": "Pune", "linkedin_url": "https://linkedin.com/in/rahul"},
    {"id": 5, "name": "Priya", "role": "Java Developer", "experience": 1, "company": "TCS", "location": "Mumbai", "linkedin_url": "https://linkedin.com/in/priya"},
    {"id": 6, "name": "Ananya", "role": "Frontend Engineer", "experience": 3, "company": "Microsoft", "location": "Pune", "linkedin_url": "https://linkedin.com/in/ananya"},
    {"id": 7, "name": "Raj", "role": "Software Engineer", "experience": 2, "company": "Any", "location": "Delhi", "linkedin_url": "https://linkedin.com/in/raj"}
]

class CandidateSearch:
    def search(self, criteria: dict) -> list:
        results = []
        for c in MOCK_CANDIDATES_DB:
            role_match = criteria["role"].lower() in c["role"].lower() or "software" in c["role"].lower()
            company_match = (criteria["company"] == "Any" or c["company"] == criteria["company"])
            if company_match or role_match:
                results.append(c)
        return results
