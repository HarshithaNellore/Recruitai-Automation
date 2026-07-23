import asyncio
from automation.linkedin import LinkedInAutomation

def send_linkedin_messages(candidate_names: list, messages: list):
    automation = LinkedInAutomation()
    # Run the async playwright code inside the sync celery task
    asyncio.run(automation.run_campaign(candidate_names, messages))
    return "Campaign completed successfully"
