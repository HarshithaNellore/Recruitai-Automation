import { Injectable, Logger } from '@nestjs/common';
import { ROLE_FAMILIES } from '../shared/role-families';
import { SearchCriteria } from '../shared/types';
import { GroqService } from '../shared/groq.service';

@Injectable()
export class PromptParserService {
  private readonly logger = new Logger(PromptParserService.name);

  constructor(private readonly groqService: GroqService) {}

  async extractRequirements(prompt: string): Promise<SearchCriteria> {
    if (!prompt || prompt.trim() === '') {
      return { ...this.fallbackExtract(''), usedFallback: true };
    }

    if (this.groqService.isConfigured()) {
      try {
        const result = await this.callGroq(prompt);
        if (result) return { ...result, usedFallback: false };
      } catch (err: any) {
        const msg = err?.message || String(err);
        if (/\b(401|403|429)\b/.test(msg) || /invalid_api_key|invalid api key|rate_limit|quota/i.test(msg)) {
          throw err;
        }
        this.logger.warn(`Groq failed: ${msg}. Falling back to regex.`);
      }
    }

    return { ...this.fallbackExtract(prompt), usedFallback: true };
  }

  private async callGroq(prompt: string): Promise<SearchCriteria | null> {
    const systemPrompt = `You are a recruiter's assistant. Extract search constraints from the user's prompt and return ONLY valid JSON with these exact keys:
{
  "role": "the job title",
  "companies": ["company1", "company2"] (or empty array if 'Any'),
  "location": "city, state, or country" (or null if not mentioned),
  "minExp": minimum years (integer),
  "maxExp": maximum years (integer, use 99 if open-ended),
  "skills": ["skill1", "skill2"],
  "count": integer (if user asks for a specific number of candidates, otherwise null)
}
If a field is not mentioned, use defaults: companies=[], location=null, minExp=0, maxExp=99, skills=[].
If seniority like "Senior" is mentioned without years, set minExp=5. For "Lead"/"Principal", set minExp=8.`;

    const text = await this.groqService.chatCompletion({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      responseFormat: { type: 'json_object' },
      temperature: 0,
      maxTokens: 1500,
    });

    const parsed = JSON.parse(text);

    this.logger.log(`Groq parsed: role="${parsed.role}" companies=[${parsed.companies?.join(', ')}] location="${parsed.location || ''}" exp=${parsed.minExp}-${parsed.maxExp} skills=[${parsed.skills?.join(', ')}]`);

    return this.computeDerivedFields(
      this.toTitleCase(parsed.role || 'Software Engineer'),
      parsed.companies || [],
      parsed.minExp ?? 0,
      parsed.maxExp ?? 99,
      parsed.skills || [],
      parsed.count || undefined,
      parsed.location ? this.toTitleCase(String(parsed.location).trim()) : undefined
    );
  }

  private computeDerivedFields(
    role: string,
    companies: string[],
    minExp: number,
    maxExp: number,
    skills: string[],
    count?: number,
    location?: string
  ): SearchCriteria {
    const roleLower = role.toLowerCase();
    let matchedFamily: string | null = null;

    // Find role family
    const sortedFamilies = Object.keys(ROLE_FAMILIES).sort((a, b) => b.length - a.length);
    for (const familyKey of sortedFamilies) {
      for (const synonym of ROLE_FAMILIES[familyKey]) {
        if (this.matchesWholePhrase(roleLower, synonym)) {
          matchedFamily = familyKey;
          break;
        }
      }
      if (matchedFamily) break;
    }

    let roleFamily: string[] = [];
    if (matchedFamily) {
      roleFamily = ROLE_FAMILIES[matchedFamily];
    } else {
      roleFamily = [roleLower];
      if (roleLower.includes('developer')) {
        roleFamily.push(roleLower.replace('developer', 'engineer'));
      } else if (roleLower.includes('engineer')) {
        roleFamily.push(roleLower.replace('engineer', 'developer'));
      }
    }

    // Build search term
    let searchTerm = role;

    if (minExp >= 8) {
      if (!['senior', 'lead', 'principal', 'staff', 'director', 'head'].some(kw => role.toLowerCase().includes(kw))) {
        searchTerm = `Senior ${searchTerm}`;
      }
    } else if (minExp >= 5) {
      if (!['senior', 'lead', 'principal', 'staff'].some(kw => role.toLowerCase().includes(kw))) {
        searchTerm = `Senior ${searchTerm}`;
      }
    }

    return {
      searchTerm,
      role,
      roleFamily,
      companies,
      ...(location ? { location } : {}),
      minExp,
      maxExp,
      skills,
      experienceDisplay: this.formatExp(minExp, maxExp),
      count,
    };
  }

  private fallbackExtract(prompt: string): SearchCriteria {
    const promptLower = prompt.toLowerCase().trim();

    // --- 0. Extract Count ---
    // Only capture a number when it refers to people/candidates or a job title, never time/experience (e.g. "2 years").
    let count: number | undefined = undefined;
    const countMatch = promptLower.match(
      /(?:^|\b(?:find|get|need|show|hire|search for|recruit)\s+(?:me\s+)?|\bme\s+)(\d+)\s+(?!years?\b|yrs?\b|months?\b|mos?\b)(?:[a-z]+\s+)*(?:candidates?|profiles?|people|folks|talent|engineers?|developers?|devs?|managers?|analysts?|architects?|scientists?|designers?|leads?|specialists?|consultants?|directors?|coordinators?|administrators?|recruiters?|associates?|programmers?)\b/i
    );
    if (countMatch && parseInt(countMatch[1], 10) > 0) {
      count = parseInt(countMatch[1], 10);
    }

    // --- 1. Extract Company ---
    let companies: string[] = [];

    // First, try to match everything after "from"/"at" up to a sentence boundary.
    // We specifically avoid matching "for" followed by role-like words (to prevent
    // "looking for AI engineer" from capturing "AI engineer" as a company).
    // Boundary markers: period, semicolon, "with", "who", "having", "in", end of string.
    const companyBlockMatch = prompt.match(
      /\b(?:from|at(?!\s+(?:least|most)))\s+(.+?)(?:\s+(?:with|who|having|in|and\s+(?:at\s+least|minimum))\b|[.;]|$)/i
    );
    // Also try "for" but only if followed by something that looks like a company (not a role)
    const companyForMatch = !companyBlockMatch
      ? prompt.match(/\bfor\s+([A-Z][A-Za-z0-9]*(?:[\s,&]+(?:and\s+)?[A-Z][A-Za-z0-9]*)*)(?:\s+(?:with|who|having|in)\b|[.;]|$)/)
      : null;

    const rawCompanyBlock = companyBlockMatch?.[1] || companyForMatch?.[1] || '';

    if (rawCompanyBlock) {
      // Split on commas, semicolons, ampersands, "and", "or"
      const rawCompanies = rawCompanyBlock
        .split(/[,;&]|\band\b|\bor\b/i)
        .map(s => s.trim())
        .filter(s => s.length > 0);

      // Filter out filler words, generic non-company nouns, role words, and experience phrases
      const filler = new Set(['any', 'a', 'the', 'an', 'least', 'most', 'all', 'companies', 'company', 'me', 'startup', 'startups', 'firm', 'firms', 'organization', 'org', 'agency', 'team', 'enterprise', 'mnc']);
      const roleWords = new Set([
        'engineer', 'developer', 'manager', 'analyst', 'architect', 'scientist',
        'designer', 'lead', 'senior', 'junior', 'intern', 'specialist', 'consultant',
        'director', 'coordinator', 'administrator', 'recruiter', 'associate',
      ]);

      companies = rawCompanies
        .map(c => c.replace(/^(?:a|an|the)\s+/i, '').trim())
        .filter(c => {
          if (!c) return false;
          const lower = c.toLowerCase();
          if (filler.has(lower)) return false;
          // Reject if it looks like a role (all words are role words)
          const words = lower.split(/\s+/);
          if (words.every(w => roleWords.has(w) || filler.has(w))) return false;
          // Reject experience phrases like "2 years"
          if (/^\d+\s*(?:years?|yrs?)/i.test(c)) return false;
          return true;
        })
        .map(c => this.toTitleCase(c));
    }

    // --- 1b. Extract Location ---
    let location: string | undefined = undefined;
    const locationMatch = prompt.match(
      /(?<!\b(?:experience|experienced|proficient|skilled|expertise)\s)\b(?:based\s+in|located\s+in|in|around|near)\s+([A-Za-z][A-Za-z\s,]*?)(?=\s+(?:with|who|having|from|at|for|and)\b|[.;]|$)/i
    );
    if (locationMatch) {
      const candidateLoc = locationMatch[1].trim().replace(/,+$/, '');
      const nonLocations = new Set(['the', 'a', 'an', 'any', 'tech', 'software', 'it', 'ai', 'ml']);
      if (candidateLoc && !nonLocations.has(candidateLoc.toLowerCase())) {
        location = this.toTitleCase(candidateLoc);
      }
    }

    // --- 2. Extract Role ---
    let role = '';
    const sortedFamilies = Object.keys(ROLE_FAMILIES).sort((a, b) => b.length - a.length);
    for (const familyKey of sortedFamilies) {
      for (const synonym of ROLE_FAMILIES[familyKey]) {
        if (this.matchesWholePhrase(promptLower, synonym)) {
          role = this.toTitleCase(familyKey);
          break;
        }
      }
      if (role) break;
    }

    if (!role) {
      const roleMatch = prompt.match(/^(?:find|search|looking for|need|hire|get|recruit)?\s*(?:me\s+)?(?:\d+\s+)?(.+?)(?:\s+(?:at|from|for|with|in)\s+)/i);
      if (roleMatch) {
        role = this.toTitleCase(roleMatch[1].trim());
      } else {
        let cleaned = promptLower.replace(/\d+[\+\-]?\s*(?:years?|yrs?)/g, '');
        cleaned = cleaned.replace(/\b(?:at|from|for|in)\s+\w+/g, '');
        cleaned = cleaned.replace(/\b(?:find|search|looking for|need|hire|get|recruit)\b/g, '');
        role = this.toTitleCase(cleaned.trim()) || 'Software Engineer';
      }
    }

    // --- 3. Extract Experience ---
    let minExp = 0;
    let maxExp = 99;

    // Match patterns like: "5+ years", "5+ yrs"
    const expPlus = promptLower.match(/(\d+)\+\s*(?:years?|yrs?)/);
    if (expPlus) {
      minExp = parseInt(expPlus[1], 10);
      maxExp = 99;
    } else {
      // Match patterns like: "3-5 years", "3–5 years"
      const expRange = promptLower.match(/(\d+)\s*[-–]\s*(\d+)\s*(?:years?|yrs?)/);
      if (expRange) {
        minExp = parseInt(expRange[1], 10);
        maxExp = parseInt(expRange[2], 10);
      } else {
        // Match patterns like: "2 years", "2 years of experience", "2 year experience",
        // "at least 3 years", "minimum 4 years", "with 2 years"
        const expSingle = promptLower.match(
          /(?:at\s+least\s+|minimum\s+|with\s+|having\s+)?(\d+)\s*(?:years?|yrs?)(?:\s+(?:of\s+)?(?:experience|exp|work))?/
        );
        if (expSingle) {
          minExp = parseInt(expSingle[1], 10);
          maxExp = 99;
        }
      }
    }

    if (promptLower.includes('junior') || promptLower.includes('entry')) {
      if (minExp === 0 && maxExp === 99) { minExp = 0; maxExp = 3; }
    } else if (promptLower.includes('senior')) {
      if (minExp === 0) { minExp = 5; }
    } else if (promptLower.includes('lead') || promptLower.includes('principal')) {
      if (minExp === 0) { minExp = 8; }
    }

    // --- 4. Extract Skills ---
    let skills: string[] = [];
    const skillsMatch = promptLower.match(/(?:skills?|knowing|proficient in|experience with|experienced in)\s*[:\-]?\s*(.+?)(?:\.|$)/);
    if (skillsMatch) {
      const rawSkills = skillsMatch[1];
      skills = rawSkills.split(/[,;&]|\band\b/).map(s => s.trim()).filter(s => s.length > 0);
    }

    return this.computeDerivedFields(role, companies, minExp, maxExp, skills, count, location);
  }

  private matchesWholePhrase(text: string, phrase: string): boolean {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![a-z0-9])${escaped}s?(?![a-z0-9])`, 'i').test(text);
  }

  private formatExp(minExp: number, maxExp: number): string {
    if (minExp === 0 && maxExp === 99) return 'Any';
    if (maxExp === 99) return `${minExp}+ years`;
    if (minExp === 0) return `0–${maxExp} years`;
    return `${minExp}–${maxExp} years`;
  }

  private toTitleCase(str: string): string {
    return str.replace(
      /\w\S*/g,
      function (txt) {
        return txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase();
      }
    );
  }
}

