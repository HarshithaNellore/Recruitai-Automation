from ddgs import DDGS
import json

with DDGS() as ddgs:
    query = 'site:linkedin.com/in/ Software Engineer Microsoft'
    print(f"Searching: {query}")
    results = [r for r in ddgs.text(query, max_results=10)]
    print(json.dumps(results, indent=2))
