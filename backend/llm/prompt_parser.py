import re

class PromptParser:
    def extract_requirements(self, prompt: str) -> dict:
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
        
        exp_match = re.search(r'(\d+)\s*-\s*(\d+)', prompt)
        experience = exp_match.group(0) if exp_match else "1-5"

        return {
            "company": company,
            "experience": experience,
            "role": role,
            "location": "India"
        }
