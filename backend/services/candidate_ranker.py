class CandidateRanker:
    def rank(self, candidates: list, criteria: dict) -> list:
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
        
        ranked.sort(key=lambda x: x["match_score"], reverse=True)
        return ranked
