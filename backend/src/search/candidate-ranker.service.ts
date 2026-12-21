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
      if (companies.some(company => nameLower.includes(company.toLowerCase()) || company.toLowerCase().includes(nameLower))) {
        return false;
      }
    }
    const badNameIndicators = [
      'linkedin', 'jobs', 'hiring', 'careers', 'company', 'page', 'group', 'top ', 'profiles', 'people named',
      'developer', 'engineer', 'manager', 'analyst', 'director', 'specialist', 'consultant', 'architect',
      'expert', 'professional', 'freelance', 'services', 'agency', 'recruiter', 'student', 'intern', 'directory'
    ];
    return !badNameIndicators.some(ind => nameLower.includes(ind));
  }

  private roleMatches(candidateRole: string, roleFamily: string[]): boolean {
    if (!candidateRole) return false;
    const roleLower = candidateRole.toLowerCase().trim();
    if (roleLower.includes('profiles') || roleLower.includes('directory') || roleLower.includes('jobs')) return false;
    return roleFamily.some(synonym => roleLower.includes(synonym) || synonym.includes(roleLower));
  }

  private isFormerEmployee(candidateRole: string, snippet: string, companyLower: string): boolean {
    const text = `${candidateRole || ''} ${snippet || ''}`.toLowerCase();
    
    // 1. Matches "former engineer at microsoft", "ex-microsoft", "past: microsoft"
    // We use \bex[\-\s] to safely catch "ex-" or "ex " without matching words like "experience"
    const regexBefore = new RegExp(`(?:former|past|previous|previously|formerly|\\bex[\\-\\s])[\\s\\w\\W]{0,60}\\b${companyLower}\\b`, 'i');
    if (regexBefore.test(text)) return true;

    // 2. Matches "microsoft - former", "microsoft (past)", "microsoft • previous"
    const regexAfter = new RegExp(`\\b${companyLower}\\b[\\s\\w\\W]{0,30}(?:former|past|previous|previously|formerly)`, 'i');
    if (regexAfter.test(text)) return true;

    return false;
  }

  private companyMatches(candidateCompany: string, candidateRole: string, snippet: string, requiredCompanies: string[]): boolean {
    if (!requiredCompanies || requiredCompanies.length === 0) return true;
    
    for (const reqCompany of requiredCompanies) {
      const reqLower = reqCompany.toLowerCase();
      
      if (this.isFormerEmployee(candidateRole, snippet, reqLower)) {
        continue;
      }

      if (candidateCompany && candidateCompany.toLowerCase() !== 'unknown' && candidateCompany.toLowerCase().includes(reqLower)) {
        return true;
      }
      if ((candidateRole || '').toLowerCase().includes(reqLower)) return true;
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

  private matchesWholeSkill(text: string, skill: string): boolean {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i').test(text);
  }

  private mayHaveLeftCompany(candidateRole: string, snippet: string, companyLower: string): boolean {
    const text = `${candidateRole || ''} ${snippet || ''}`;
    const escaped = companyLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const companyPattern = new RegExp(`\\b${escaped}\\b`, 'i');
    if (!companyPattern.test(text)) return false;

    const educationPattern = /\b(?:university|college|institute|school|b\.?tech|m\.?tech|b\.?e|b\.?sc|m\.?sc|mba|ph\.?d|bachelor|master|degree|education)\b/i;
    const endDatePattern = /\b(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:[a-z]{3,9}\s+)?(?:19|20)\d{2}\b/i;
    const presentDatePattern = /\b(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:present|current|now)\b/i;
    const presentPattern = /\b(?:present|current|now)\b/i;

    // Split on section/entry delimiters so another employer's or education's dates stay isolated
    const clauses = text.split(/(?:\.\.\.|[|;\n]|(?=\b(?:Experience|Education)\s*:))/i);

    for (const clause of clauses) {
      if (!companyPattern.test(clause)) continue;
      if (educationPattern.test(clause)) continue;

      // Prefer a date range directly following the required company (within the same role entry)
      const afterCompanyMatch = clause.match(new RegExp(`\\b${escaped}\\b([\\s\\S]{0,60})`, 'i'));
      if (afterCompanyMatch) {
        const after = afterCompanyMatch[1];
        // Stop before another employer marker like "at <OtherCompany>"
        const beforeNextEmployer = after.split(/\bat\s+[A-Z]/)[0];
        if (presentDatePattern.test(beforeNextEmployer)) return false;
        if (endDatePattern.test(beforeNextEmployer)) return true;
      }

      // Otherwise only treat the clause's date range as belonging to this company if the clause has no other employer
      const hasOtherEmployer = /\bat\s+[A-Z]/i.test(clause.replace(companyPattern, ''));
      if (!hasOtherEmployer && endDatePattern.test(clause) && !presentPattern.test(clause)) {
        return true;
      }
    }

    return false;
  }

  private scoreCompany(candidateCompany: string, candidateRole: string, snippet: string, criteria: SearchCriteria): [number, string, boolean] {
    const requiredCompanies = criteria.companies;
    if (!requiredCompanies || requiredCompanies.length === 0) return [25, '✓ Company: Any (no restriction)', false];
    
    for (const reqCompany of requiredCompanies) {
      const reqLower = reqCompany.toLowerCase();

      if (this.isFormerEmployee(candidateRole, snippet, reqLower)) {
        continue;
      }

      if (this.mayHaveLeftCompany(candidateRole, snippet, reqLower)) {
        return [12, `△ Company: ${reqCompany} (May have left)`, true];
      }

      if (candidateCompany && candidateCompany.toLowerCase() !== 'unknown' && candidateCompany.toLowerCase().includes(reqLower)) {
        return [25, `✓ Company: ${candidateCompany}`, false];
      }
      
      if ((candidateRole || '').toLowerCase().includes(reqLower)) {
        return [25, `✓ Company (in title): ${reqCompany}`, false];
      }
    }
    
    return [0, `✗ Company: Not found (required: ${requiredCompanies.join(' OR ')})`, false];
  }

  private scoreExperience(candidateExpText: string, snippet: string, criteria: SearchCriteria): [number, string, boolean] {
    const { minExp, maxExp } = criteria;
    let foundExp: number | null = null;
    const allText = `${candidateExpText || ''} ${snippet || ''}`.toLowerCase();
    
    const expMatches = [
      ...(allText.match(/(\d+)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[a-z]+\s+){0,3}(?:experience|exp)\b/g) || []),
      ...(allText.match(/experience\s*[:\-]?\s*(\d+)\+?\s*(?:years?|yrs?)\b/g) || []),
    ];
    if (expMatches.length > 0) {
      const numbers = expMatches.map(m => {
        const match = m.match(/(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      });
      foundExp = Math.max(...numbers);
    }

    if (foundExp !== null) {
      if (minExp <= foundExp && foundExp <= maxExp) return [15, `✓ Experience: ~${foundExp} years (required: ${criteria.experienceDisplay})`, false];
      if (foundExp >= minExp && maxExp === 99) return [15, `✓ Experience: ~${foundExp} years (required: ${criteria.experienceDisplay})`, false];
      if (Math.abs(foundExp - minExp) <= 2) return [8, `△ Experience: ~${foundExp} years (required: ${criteria.experienceDisplay})`, true];
      return [3, `✗ Experience: ~${foundExp} years (required: ${criteria.experienceDisplay})`, true];
    }

    return [7, `△ Experience: Unknown (required: ${criteria.experienceDisplay})`, false];
  }

  private scoreSkills(snippet: string, criteria: SearchCriteria): [number, string] {
    const requiredSkills = criteria.skills || [];
    if (requiredSkills.length === 0) return [15, '✓ Skills: No specific skills required'];
    
    const text = snippet || '';
    const found: string[] = [];
    const missing: string[] = [];
    
    for (const skill of requiredSkills) {
      if (this.matchesWholeSkill(text, skill)) found.push(skill);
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
    const rankTiers = new Map<RankedCandidate, number>();
    for (const c of filtered) {
      const matchReasons: string[] = [];
      
      const [roleScore, roleReason] = this.scoreRole(c.role, criteria);
      matchReasons.push(roleReason);
      
      const [companyScore, companyReason, mayHaveLeft] = this.scoreCompany(c.company, c.role, c.snippet, criteria);
      matchReasons.push(companyReason);
      
      const [expScore, expReason, expFailed] = this.scoreExperience(c.role, c.snippet, criteria);
      matchReasons.push(expReason);
      
      const [skillsScore, skillsReason] = this.scoreSkills(c.snippet, criteria);
      matchReasons.push(skillsReason);
      
      const [seniorityScore, seniorityReason] = this.scoreSeniority(c.role, c.snippet, criteria);
      matchReasons.push(seniorityReason);

      let total = roleScore + companyScore + expScore + skillsScore + seniorityScore;
      total = Math.min(total, 95);
      
      if (total >= 50) {
        const rankedCandidate: RankedCandidate = {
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
        };
        rankTiers.set(rankedCandidate, (expFailed ? 2 : 0) + (mayHaveLeft ? 1 : 0));
        ranked.push(rankedCandidate);
      }
    }

    // Initial sort by tier (met/unknown & current first, may-have-left next, exp-failed last), then score
    ranked.sort((a, b) => {
      const tierDiff = (rankTiers.get(a) ?? 0) - (rankTiers.get(b) ?? 0);
      if (tierDiff !== 0) return tierDiff;
      return b.matchScore - a.matchScore;
    });

    // If multiple companies were requested, round-robin them to ensure balanced representation
    if (criteria.companies && criteria.companies.length > 1) {
      const grouped: { [company: string]: RankedCandidate[] } = {};
      
      for (const c of ranked) {
        let matchedCompany = 'Other';
        for (const reqComp of criteria.companies) {
          const reqLower = reqComp.toLowerCase();
          if (
            (c.company && c.company.toLowerCase() !== 'unknown' && c.company.toLowerCase().includes(reqLower)) ||
            ((c.role || '').toLowerCase().includes(reqLower)) ||
            ((c.snippet || '').toLowerCase().includes(reqLower))
          ) {
            matchedCompany = reqComp;
            break;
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
