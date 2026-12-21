import { Injectable } from '@nestjs/common';
import { RawCandidate, RankedCandidate, SearchCriteria } from '../shared/types';

@Injectable()
export class CandidateRankerService {
  private isValidProfileUrl(url: string): boolean {
    if (!url) return false;
    const badPatterns = ['/company/', '/jobs/', '/dir/', '/posts/', '/pulse/', '/groups/', '/school/', '/learning/'];
    return !badPatterns.some(p => url.includes(p));
  }

  private isPersonName(name: string, companies: string[]): boolean {
    if (!name || name.trim().length < 2) return false;
    const nameLower = name.toLowerCase().trim();
    
    if (companies && companies.length > 0) {
      if (companies.some(company => nameLower === company.toLowerCase())) {
        return false;
      }
    }

    // These indicate the result is NOT a person's profile (e.g. a company page,
    // job listing, or directory entry). We check each word individually so that
    // real names like "Paige Archer" aren't false-positive filtered.
    const nonPersonPageIndicators = [
      'linkedin', 'jobs', 'hiring', 'careers', 'company', 'page', 'group',
      'profiles', 'people named', 'directory', 'services', 'agency',
    ];
    if (nonPersonPageIndicators.some(ind => nameLower.includes(ind))) return false;

    // If the ENTIRE name is just a role title (e.g. "Software Engineer"),
    // it's not a person. But if it's "John Engineer" we keep it.
    const roleTitles = [
      'developer', 'engineer', 'manager', 'analyst', 'director', 'specialist',
      'consultant', 'architect', 'expert', 'professional', 'freelance',
      'recruiter', 'student', 'intern',
    ];
    const nameWords = nameLower.split(/\s+/);
    if (nameWords.length <= 2 && nameWords.every(w => roleTitles.includes(w) || ['senior', 'junior', 'lead', 'staff', 'principal', 'top'].includes(w))) {
      return false;
    }

    return true;
  }

  private roleMatches(candidateRole: string, roleFamily: string[]): boolean {
    if (!candidateRole) return false;
    const roleLower = candidateRole.toLowerCase().trim();
    if (roleLower.includes('profiles') || roleLower.includes('directory') || roleLower.includes('jobs')) return false;
    return roleFamily.some(synonym => roleLower.includes(synonym) || synonym.includes(roleLower));
  }

  private isFormerEmployee(candidateRole: string, snippet: string, companyLower: string): boolean {
    const text = `${candidateRole || ''} ${snippet || ''}`.toLowerCase();
    
    // Only match unambiguous former-employment patterns.
    // We intentionally exclude "past" and "previous" as standalone keywords because
    // they appear in too many non-employment contexts like:
    //   - "Over the past 5 years at Google" (means CURRENTLY at Google)
    //   - "Previous projects include..." (not about former employer)
    //   - "Past work includes Azure AI" (not about former employer)
    
    // Pattern 1: "former/formerly/ex-" closely before company (within ~30 chars of word/space)
    const regexBefore = new RegExp(
      `(?:former(?:ly)?|\\bex[\\-])[\\w\\s]{0,30}\\b${companyLower}\\b`, 'i'
    );
    if (regexBefore.test(text)) return true;

    // Pattern 2: company followed closely by "(former)" or "- former" or "• formerly"
    const regexAfter = new RegExp(
      `\\b${companyLower}\\b[\\s\\-•·(]{0,5}(?:former(?:ly)?|\\bex\\b)`, 'i'
    );
    if (regexAfter.test(text)) return true;

    return false;
  }

  private companyMatches(candidateCompany: string, candidateRole: string, snippet: string, requiredCompanies: string[]): boolean {
    if (!requiredCompanies || requiredCompanies.length === 0) return true;
    
    for (const reqCompany of requiredCompanies) {
      const reqLower = reqCompany.toLowerCase();
      
      // Skip former employees — they used to work there but don't anymore
      if (this.isFormerEmployee(candidateRole, snippet, reqLower)) {
        continue;
      }

      // Check the parsed company field
      if (candidateCompany && candidateCompany.toLowerCase() !== 'unknown' && candidateCompany.toLowerCase().includes(reqLower)) {
        return true;
      }
      // Check if company appears in the role/title text
      if ((candidateRole || '').toLowerCase().includes(reqLower)) return true;
      // Check if company appears in the snippet (Bug 3 fix: LinkedIn snippets
      // often contain the company name even when it wasn't parsed into the company field)
      if ((snippet || '').toLowerCase().includes(reqLower)) return true;
    }
    
    return false;
  }

  private scoreRole(candidateRole: string, criteria: SearchCriteria): [number, string] {
    if (!candidateRole) return [0, '✗ Role: Unknown'];
    
    const roleLower = candidateRole.toLowerCase();
    const reqRole = criteria.role.toLowerCase();
    const roleFamily = criteria.roleFamily;

    if (roleLower.includes(reqRole) || reqRole.includes(roleLower)) {
      return [35, `✓ Role: ${candidateRole} (exact match)`];
    }

    for (const synonym of roleFamily) {
      if (roleLower.includes(synonym) || synonym.includes(roleLower)) {
        return [28, `✓ Role: ${candidateRole} (related role)`];
      }
    }

    const reqWords = new Set(reqRole.split(' '));
    const roleWords = new Set(roleLower.split(' '));
    const overlap = [...reqWords].filter(x => roleWords.has(x));
    
    if (overlap.length > 0) {
      const score = Math.floor(15 * overlap.length / reqWords.size);
      return [score, `△ Role: ${candidateRole} (partial match)`];
    }

    return [0, `✗ Role: ${candidateRole} (no match)`];
  }

  private scoreCompany(candidateCompany: string, candidateRole: string, snippet: string, criteria: SearchCriteria): [number, string] {
    const requiredCompanies = criteria.companies;
    if (!requiredCompanies || requiredCompanies.length === 0) return [25, '✓ Company: Any (no restriction)'];
    
    for (const reqCompany of requiredCompanies) {
      const reqLower = reqCompany.toLowerCase();

      if (this.isFormerEmployee(candidateRole, snippet, reqLower)) {
        continue;
      }

      if (candidateCompany && candidateCompany.toLowerCase() !== 'unknown' && candidateCompany.toLowerCase().includes(reqLower)) {
        return [25, `✓ Company: ${candidateCompany}`];
      }
      
      if ((candidateRole || '').toLowerCase().includes(reqLower)) {
        return [25, `✓ Company (in title): ${reqCompany}`];
      }

      // Also check snippet for company name (matches companyMatches logic)
      if ((snippet || '').toLowerCase().includes(reqLower)) {
        return [20, `✓ Company (in snippet): ${reqCompany}`];
      }
    }
    
    return [0, `✗ Company: Not found (required: ${requiredCompanies.join(' OR ')})`];
  }

  private scoreExperience(candidateExpText: string, snippet: string, criteria: SearchCriteria): [number, string] {
    const { minExp, maxExp } = criteria;
    let foundExp: number | null = null;
    const allText = `${candidateExpText || ''} ${snippet || ''}`.toLowerCase();
    
    const expMatches = allText.match(/(\d+)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*(?:experience|exp)?/g);
    if (expMatches) {
      const numbers = expMatches.map(m => {
        const match = m.match(/(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      });
      foundExp = Math.max(...numbers);
    }

    let seniorityExp: number | null = null;
    if (['principal', 'distinguished', 'fellow', 'vp '].some(kw => allText.includes(kw))) seniorityExp = 15;
    else if (['staff', 'director'].some(kw => allText.includes(kw))) seniorityExp = 12;
    else if (['lead', 'head '].some(kw => allText.includes(kw))) seniorityExp = 10;
    else if (['senior', 'sr.', 'sr '].some(kw => allText.includes(kw))) seniorityExp = 7;
    else if (['junior', 'jr.', 'jr ', 'intern', 'fresher', 'trainee', 'entry'].some(kw => allText.includes(kw))) seniorityExp = 1;

    const estimatedExp = foundExp ?? seniorityExp;

    if (estimatedExp !== null) {
      // Check if estimated experience falls within the required range
      // When maxExp is 99 (open-ended), any exp >= minExp qualifies
      if (estimatedExp >= minExp && (maxExp === 99 || estimatedExp <= maxExp)) {
        return [15, `✓ Experience: ~${estimatedExp} years (required: ${criteria.experienceDisplay})`];
      }
      // Close enough — within 2 years of the minimum
      if (Math.abs(estimatedExp - minExp) <= 2) return [8, `△ Experience: ~${estimatedExp} years (required: ${criteria.experienceDisplay})`];
      return [3, `✗ Experience: ~${estimatedExp} years (required: ${criteria.experienceDisplay})`];
    }

    return [7, `△ Experience: Unknown (required: ${criteria.experienceDisplay})`];
  }

  private scoreSkills(snippet: string, criteria: SearchCriteria): [number, string] {
    const requiredSkills = criteria.skills || [];
    if (requiredSkills.length === 0) return [15, '✓ Skills: No specific skills required'];
    
    const text = (snippet || '').toLowerCase();
    const found: string[] = [];
    const missing: string[] = [];
    
    for (const skill of requiredSkills) {
      if (text.includes(skill.toLowerCase())) found.push(skill);
      else missing.push(skill);
    }

    if (missing.length === 0) return [15, `✓ Skills: ${found.join(', ')}`];
    if (found.length > 0) {
      const score = Math.floor(15 * found.length / requiredSkills.length);
      const reason = `△ Skills: Found ${found.join(', ')}` + (missing.length ? ` | Missing: ${missing.join(', ')}` : '');
      return [score, reason];
    }
    return [0, `✗ Skills: Missing ${missing.join(', ')}`];
  }

  private scoreSeniority(candidateRole: string, snippet: string, criteria: SearchCriteria): [number, string] {
    const { minExp } = criteria;
    const allText = `${candidateRole || ''} ${snippet || ''}`.toLowerCase();
    
    const hasSenior = ['senior', 'lead', 'staff', 'principal', 'director', 'head', 'manager'].some(kw => allText.includes(kw));
    const hasJunior = ['junior', 'intern', 'fresher', 'trainee', 'entry level'].some(kw => allText.includes(kw));

    if (minExp >= 5 && hasSenior) return [5, '✓ Seniority: Senior level matches requirement'];
    if (minExp >= 5 && hasJunior) return [0, '✗ Seniority: Junior level, but senior required'];
    if (minExp <= 2 && hasJunior) return [5, '✓ Seniority: Entry level matches requirement'];
    if (minExp <= 2 && hasSenior) return [1, '✗ Seniority: Senior level, but junior required'];
    
    return [3, '△ Seniority: Unable to determine'];
  }

  private getConfidenceLabel(score: number): string {
    if (score >= 95) return 'Excellent Match';
    if (score >= 85) return 'Strong Match';
    if (score >= 70) return 'Good Match';
    if (score >= 50) return 'Partial Match';
    return 'Weak Match';
  }

  rank(candidates: RawCandidate[], criteria: SearchCriteria): RankedCandidate[] {
    const filtered: RawCandidate[] = [];

    // --- PHASE 1: MANDATORY FILTERS ---
    for (const c of candidates) {
      if (!this.isValidProfileUrl(c.linkedinUrl)) continue;
      if (!this.isPersonName(c.name, criteria.companies)) continue;
      if (!this.roleMatches(c.role, criteria.roleFamily)) continue;
      if (!this.companyMatches(c.company, c.role, c.snippet, criteria.companies)) continue;
      
      const minExp = criteria.minExp;
      if (minExp >= 5) {
        const text = `${c.role || ''} ${c.snippet || ''}`.toLowerCase();
        if (['junior', 'fresher', 'intern', 'trainee', 'entry level'].some(kw => text.includes(kw))) {
          continue;
        }
      }
      filtered.push(c);
    }

    // --- PHASE 2: WEIGHTED SCORING ---
    const ranked: RankedCandidate[] = [];
    for (const c of filtered) {
      const matchReasons: string[] = [];
      
      const [roleScore, roleReason] = this.scoreRole(c.role, criteria);
      matchReasons.push(roleReason);
      
      const [companyScore, companyReason] = this.scoreCompany(c.company, c.role, c.snippet, criteria);
      matchReasons.push(companyReason);
      
      const [expScore, expReason] = this.scoreExperience(c.role, c.snippet, criteria);
      matchReasons.push(expReason);
      
      const [skillsScore, skillsReason] = this.scoreSkills(c.snippet, criteria);
      matchReasons.push(skillsReason);
      
      const [seniorityScore, seniorityReason] = this.scoreSeniority(c.role, c.snippet, criteria);
      matchReasons.push(seniorityReason);

      let total = roleScore + companyScore + expScore + skillsScore + seniorityScore;
      total = Math.min(total, 95);
      
      if (total >= 50) {
        ranked.push({
          ...c,
          matchScore: total,
          confidence: this.getConfidenceLabel(total),
          matchReasons,
          scoreBreakdown: {
            role: roleScore,
            company: companyScore,
            experience: expScore,
            skills: skillsScore,
            seniority: seniorityScore,
          },
        });
      }
    }

    // Initial sort by score
    ranked.sort((a, b) => b.matchScore - a.matchScore);

    // If multiple companies were requested, round-robin them to ensure balanced representation
    if (criteria.companies && criteria.companies.length > 1) {
      const grouped: { [company: string]: RankedCandidate[] } = {};
      
      for (const c of ranked) {
        let matchedCompany = 'Other';

        // Priority 1: Match based on the parsed company field (most reliable)
        for (const reqComp of criteria.companies) {
          const reqLower = reqComp.toLowerCase();
          if (c.company && c.company.toLowerCase() !== 'unknown' && c.company.toLowerCase().includes(reqLower)) {
            matchedCompany = reqComp;
            break;
          }
        }

        // Priority 2: Match based on role text
        if (matchedCompany === 'Other') {
          for (const reqComp of criteria.companies) {
            const reqLower = reqComp.toLowerCase();
            if ((c.role || '').toLowerCase().includes(reqLower)) {
              matchedCompany = reqComp;
              break;
            }
          }
        }

        // Priority 3: Match based on snippet (least reliable — can have incidental mentions)
        if (matchedCompany === 'Other') {
          for (const reqComp of criteria.companies) {
            const reqLower = reqComp.toLowerCase();
            if ((c.snippet || '').toLowerCase().includes(reqLower)) {
              matchedCompany = reqComp;
              break;
            }
          }
        }
        
        if (!grouped[matchedCompany]) {
          grouped[matchedCompany] = [];
        }
        grouped[matchedCompany].push(c);
      }
      
      const roundRobinRanked: RankedCandidate[] = [];
      const keys = Object.keys(grouped);
      let candidatesRemaining = true;
      let index = 0;
      
      while (candidatesRemaining) {
        candidatesRemaining = false;
        for (const k of keys) {
          if (index < grouped[k].length) {
            roundRobinRanked.push(grouped[k][index]);
            candidatesRemaining = true;
          }
        }
        index++;
      }
      
      return roundRobinRanked;
    }

    return ranked;
  }
}
