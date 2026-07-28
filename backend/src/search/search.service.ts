import { Injectable, Logger } from '@nestjs/common';
import { SearchCriteria, RawCandidate } from '../shared/types';
import { COMMON_SKILLS } from '../shared/role-families';
@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private serpApiKey: string | null = null;

  constructor() {
    this.serpApiKey = process.env.SERPAPI_KEY || null;
    if (this.serpApiKey) {
      this.logger.log('SerpAPI initialized for LinkedIn profile search');
    } else {
      this.logger.warn('No SERPAPI_KEY found. Profile search will not work.');
    }
  }

  async fetchLinkedInCandidates(criteria: SearchCriteria): Promise<RawCandidate[]> {
    if (this.serpApiKey) {
      try {
        const candidates = await this.searchViaSerpApi(criteria);
        if (candidates.length > 0) return candidates;
        this.logger.warn('SerpAPI returned 0 results.');
      } catch (err: any) {
        this.logger.error(`SerpAPI error: ${err.message}`);
      }
    }

    return [];
  }

  private async searchViaSerpApi(criteria: SearchCriteria): Promise<RawCandidate[]> {
    const companiesToSearch = criteria.companies && criteria.companies.length > 0 ? criteria.companies : [''];
    const candidates: RawCandidate[] = [];
    
    const targetFetch = criteria.count ? Math.max(15, criteria.count * 2) : 15;
    const resultsPerCompany = Math.max(4, Math.ceil(targetFetch / companiesToSearch.length));

    const promises = companiesToSearch.map(async (company) => {
      const query = company 
        ? `${criteria.searchTerm} ${company} site:linkedin.com/in`
        : `${criteria.searchTerm} site:linkedin.com/in`;
        
      this.logger.log(`SerpAPI query: "${query}"`);

      const url = new URL('https://serpapi.com/search.json');
      url.searchParams.set('q', query);
      url.searchParams.set('engine', 'google');
      url.searchParams.set('num', resultsPerCompany.toString());
      url.searchParams.set('api_key', this.serpApiKey!);

      try {
        const res = await fetch(url.toString());
        if (!res.ok) {
          this.logger.error(`SerpAPI error: ${await res.text()}`);
          return [];
        }
        const data = await res.json();
        return data.organic_results || [];
      } catch (err: any) {
        this.logger.error(`SerpAPI fetch error: ${err.message}`);
        return [];
      }
    });

    const resultsArrays = await Promise.all(promises);
    
    let candidateId = 100;
    for (const results of resultsArrays) {
      for (const r of results) {
        const title = r.title || '';
        const url = r.link || '';
        const snippet = r.snippet || '';

        if (!url.includes('/in/')) continue;

        const parts = title.split(' - ');
        let name = parts.length > 0 ? parts[0].trim() : '';
        name = name.replace(/\s*\|\s*LinkedIn\s*$/i, '').trim();

        let currentRole = parts.length > 1 ? parts[1].replace(/\s*\|\s*LinkedIn\s*$/i, '').trim() : '';
        let currentCompany = parts.length > 2 ? parts[2].replace(/\s*\|\s*LinkedIn\s*$/i, '').trim() : 'Unknown';
        currentCompany = currentCompany.split('|')[0].trim();

        const skillsFound: string[] = [];
        const snippetLower = snippet.toLowerCase();
        for (const skill of COMMON_SKILLS) {
          if (snippetLower.includes(skill.toLowerCase())) {
            skillsFound.push(skill.charAt(0).toUpperCase() + skill.slice(1));
          }
        }

        if (name && name.length > 1) {
          candidates.push({
            id: candidateId++,
            name,
            role: currentRole,
            company: currentCompany,
            linkedinUrl: url,
            location: '—',
            snippet,
            skills: skillsFound,
          });
        }
      }
    }

    this.logger.log(`Parsed ${candidates.length} LinkedIn profiles from SerpAPI across ${companiesToSearch.length} companies`);
    return candidates;
  }


  generateEmptySuggestions(criteria: SearchCriteria): string[] {
    const suggestions: string[] = [];
    if (criteria.companies && criteria.companies.length > 0) {
      suggestions.push(`Remove the company restriction (currently: ${criteria.companies.join(' OR ')})`);
    }
    if (criteria.minExp >= 5) {
      suggestions.push(`Lower the experience requirement (currently: ${criteria.experienceDisplay})`);
    }
    suggestions.push(`Try related roles (e.g. similar to ${criteria.role})`);
    if (criteria.skills && criteria.skills.length > 0) {
      suggestions.push('Remove or reduce the skill requirements');
    }
    return suggestions;
  }
}
