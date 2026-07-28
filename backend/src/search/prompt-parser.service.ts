import { Injectable, Logger } from '@nestjs/common';
import { ROLE_FAMILIES } from '../shared/role-families';
import { SearchCriteria } from '../shared/types';

@Injectable()
export class PromptParserService {
  private readonly logger = new Logger(PromptParserService.name);
  private groqKey: string | null = null;

  constructor() {
    this.groqKey = process.env.GROQ_API_KEY || null;
    if (this.groqKey) {
      this.logger.log('Groq API (Llama 3.3 70B) initialized for prompt parsing');
    } else {
      this.logger.warn('No GROQ_API_KEY found. Using regex parser only.');
    }
  }

  async extractRequirements(prompt: string): Promise<SearchCriteria> {
    if (!prompt || prompt.trim() === '') {
      return this.fallbackExtract('');
    }

    if (this.groqKey) {
      try {
        const result = await this.callGroq(prompt);
        if (result) return result;
      } catch (err: any) {
        this.logger.warn(`Groq failed: ${err.message || err}. Falling back to regex.`);
      }
    }

    return this.fallbackExtract(prompt);
  }

  private async callGroq(prompt: string): Promise<SearchCriteria | null> {
    const systemPrompt = `You are a recruiter's assistant. Extract search constraints from the user's prompt and return ONLY valid JSON with these exact keys:
{
  "role": "the job title",
  "companies": ["company1", "company2"] (or empty array if 'Any'),
  "minExp": minimum years (integer),
  "maxExp": maximum years (integer, use 99 if open-ended),
  "skills": ["skill1", "skill2"],
  "count": integer (if user asks for a specific number of candidates, otherwise null)
}
If a field is not mentioned, use defaults: companies=[], minExp=0, maxExp=99, skills=[].
If seniority like "Senior" is mentioned without years, set minExp=5. For "Lead"/"Principal", set minExp=8.`;

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
        max_tokens: 300,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Groq API ${res.status}: ${errBody}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(text);

    this.logger.log(`Groq parsed: role="${parsed.role}" companies=[${parsed.companies?.join(', ')}] exp=${parsed.minExp}-${parsed.maxExp} skills=[${parsed.skills?.join(', ')}]`);

    return this.computeDerivedFields(
      this.toTitleCase(parsed.role || 'Software Engineer'),
      parsed.companies || [],
      parsed.minExp ?? 0,
      parsed.maxExp ?? 99,
      parsed.skills || [],
      parsed.count || undefined
    );
  }

  private computeDerivedFields(
    role: string,
    companies: string[],
    minExp: number,
    maxExp: number,
    skills: string[],
    count?: number
  ): SearchCriteria {
    const roleLower = role.toLowerCase();
    let matchedFamily: string | null = null;
    
    // Find role family
    const sortedFamilies = Object.keys(ROLE_FAMILIES).sort((a, b) => b.length - a.length);
    for (const familyKey of sortedFamilies) {
      for (const synonym of ROLE_FAMILIES[familyKey]) {
        if (roleLower.includes(synonym)) {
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
    let count: number | undefined = undefined;
    const countMatch = promptLower.match(/(?:find|get|need|show|hire|search for)?\s*(?:me\s+)?(\d+)\s+/i);
    if (countMatch && parseInt(countMatch[1]) > 0) {
      count = parseInt(countMatch[1]);
    }

    // --- 1. Extract Company ---
    let companies: string[] = [];
    const companyMatch = prompt.match(/\b(?:from|at|for)\s+([A-Za-z0-9]+(?:[\s'-][A-Za-z0-9]+)*)/i);
    if (companyMatch) {
      const rawCompanies = companyMatch[1].split(/[,;&]|\band\b/).map(s => s.trim()).filter(s => s.length > 0);
      const filler = new Set(['any', 'a', 'the', 'an', 'least', 'most', 'all', 'companies', 'company']);
      companies = rawCompanies.filter(c => !filler.has(c.toLowerCase())).map(c => this.toTitleCase(c));
    }

    // --- 2. Extract Role ---
    let role = '';
    const sortedFamilies = Object.keys(ROLE_FAMILIES).sort((a, b) => b.length - a.length);
    for (const familyKey of sortedFamilies) {
      for (const synonym of ROLE_FAMILIES[familyKey]) {
        if (promptLower.includes(synonym)) {
          role = this.toTitleCase(familyKey);
          break;
        }
      }
      if (role) break;
    }

    if (!role) {
      const roleMatch = prompt.match(/^(?:find|search|looking for|need|hire|get|recruit)?\s*(.+?)(?:\s+(?:at|from|for|with)\s+)/i);
      if (roleMatch) {
        role = this.toTitleCase(roleMatch[1].trim());
      } else {
        let cleaned = promptLower.replace(/\d+[\+\-]?\s*(?:years?|yrs?)/g, '');
        cleaned = cleaned.replace(/\b(?:at|from|for)\s+\w+/g, '');
        cleaned = cleaned.replace(/\b(?:find|search|looking for|need|hire|get|recruit)\b/g, '');
        role = this.toTitleCase(cleaned.trim()) || 'Software Engineer';
      }
    }

    // --- 3. Extract Experience ---
    let minExp = 0;
    let maxExp = 99;

    const expPlus = promptLower.match(/(\d+)\+\s*(?:years?|yrs?)/);
    if (expPlus) {
      minExp = parseInt(expPlus[1], 10);
      maxExp = 99;
    } else {
      const expRange = promptLower.match(/(\d+)\s*[-–]\s*(\d+)\s*(?:years?|yrs?)/);
      if (expRange) {
        minExp = parseInt(expRange[1], 10);
        maxExp = parseInt(expRange[2], 10);
      } else {
        const expSingle = promptLower.match(/(\d+)\s*(?:years?|yrs?)/);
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

    return this.computeDerivedFields(role, companies, minExp, maxExp, skills, count);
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

