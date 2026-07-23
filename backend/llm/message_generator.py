class MessageGenerator:
    def generate(self, candidate: dict, company: str, role: str) -> str:
        # Simulate LLM generating a personalized message
        message = (
            f"Hi {candidate['name']},\n\n"
            f"I noticed your experience working on backend systems at {candidate['company']}. "
            f"We're currently hiring for {role} roles and thought your profile would be a great fit.\n\n"
            f"Would you be interested in a short discussion?"
        )
        return message
