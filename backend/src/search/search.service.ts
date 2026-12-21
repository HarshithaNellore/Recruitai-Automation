import { Injectable, Logger } from '@nestjs/common';
import { SearchCriteria, RawCandidate } from '../shared/types';
import { COMMON_SKILLS } from '../shared/role-families';
import { CandidateRankerService } from './candidate-ranker.service';

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private serpApiKey: string | null = null;

  constructor(private readonly ranker: CandidateRankerService) {
    this.serpApiKey = process.env.SERPAPI_KEY || null;
    if (this.serpApiKey) {
      this.logger.log('SerpAPI initialized for LinkedIn profile search');
    } else {
      this.logger.warn('No SERPAPI_KEY found. Profile search will not work.');
    }
  }

  private matchesWholeSkill(text: string, skill: string): boolean {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i').test(text);
  }

  async fetchLinkedInCandidates(criteria: SearchCriteria): Promise<RawCandidate[]> {
    if (this.serpApiKey) {
      const candidates = await this.searchViaSerpApi(criteria);
      if (candidates.length === 0) {
        this.logger.warn('SerpAPI returned 0 results.');
      }
      return candidates;
    }

    return [];
  }

  private async searchViaSerpApi(criteria: SearchCriteria): Promise<RawCandidate[]> {
    const companiesToSearch = criteria.companies && criteria.companies.length > 0 ? criteria.companies : [''];
    const candidates: RawCandidate[] = [];
    const seenUrls = new Set<string>();
    
    const maxPages = 3;
    const resultsPerPage = 10;
    const totalTarget = criteria.count || 10;

    // Distribute the target evenly across companies so each gets fair representation.
    // e.g., 12 candidates across 3 companies = 4 per company.
    const perCompanyTarget = companiesToSearch.length > 1
      ? Math.max(2, Math.ceil(totalTarget / companiesToSearch.length))
      : totalTarget;

    let candidateId = 100;

    // Search each company independently with its own budget
    for (const company of companiesToSearch) {
      const query = [criteria.searchTerm, company, criteria.location, 'site:linkedin.com/in']
        .filter(Boolean)
        .join(' ');
        
      this.logger.log(`SerpAPI query: "${query}" (per-company target: ${perCompanyTarget})`);

      // Build a single-company criteria to check per-company qualifying count
      const singleCompanyCriteria: SearchCriteria = {
        ...criteria,
        companies: company ? [company] : [],
      };

      // Track candidates found for THIS company only
      const companyCandidates: RawCandidate[] = [];

      for (let page = 0; page < maxPages; page++) {
        const url = new URL('https://serpapi.com/search.json');
        url.searchParams.set('q', query);
        url.searchParams.set('engine', 'google');
        url.searchParams.set('num', resultsPerPage.toString());
        url.searchParams.set('start', (page * resultsPerPage).toString());
        url.searchParams.set('api_key', this.serpApiKey!);

        try {
          const res = await fetch(url.toString());
          if (!res.ok) {
            const errText = await res.text();
            this.logger.error(`SerpAPI error (page ${page}, status ${res.status}): ${errText}`);
            throw new Error(`SerpAPI error (${res.status}): ${errText}`);
          }
          const data = await res.json();
          if (data.error) {
            if (/hasn't returned any results/i.test(data.error)) {
              this.logger.log(`SerpAPI returned no results for "${company}" page ${page}: ${data.error}`);
              break;
            }
            this.logger.error(`SerpAPI API error: ${data.error}`);
            throw new Error(`SerpAPI error: ${data.error}`);
          }
          const results = data.organic_results || [];

          if (results.length === 0) {
            this.logger.log(`SerpAPI returned 0 results for "${company}" page ${page}. Stopping pagination.`);
            break;
          }

          for (const r of results) {
            const title = r.title || '';
            const profileUrl = r.link || '';
            const snippet = r.snippet || '';

            if (!profileUrl.includes('/in/')) continue;
            if (seenUrls.has(profileUrl)) continue;
            seenUrls.add(profileUrl);

            const parts = title.split(' - ');
            let name = parts.length > 0 ? parts[0].trim() : '';
            name = name.replace(/\s*\|\s*LinkedIn\s*$/i, '').trim();

            let currentRole = parts.length > 1 ? parts[1].replace(/\s*\|\s*LinkedIn\s*$/i, '').trim() : '';
            let currentCompany = parts.length > 2 ? parts[2].replace(/\s*\|\s*LinkedIn\s*$/i, '').trim() : 'Unknown';
            currentCompany = currentCompany.split('|')[0].trim();

            const skillsFound: string[] = [];
            for (const skill of COMMON_SKILLS) {
              if (this.matchesWholeSkill(snippet, skill)) {
                skillsFound.push(skill.charAt(0).toUpperCase() + skill.slice(1));
              }
            }

            if (name && name.length > 1) {
              const candidate: RawCandidate = {
                id: candidateId++,
                name,
                role: currentRole,
                company: currentCompany,
                linkedinUrl: profileUrl,
                location: '—',
                snippet,
                skills: skillsFound,
              };
              companyCandidates.push(candidate);
              candidates.push(candidate);
            }
          }

          // Check per-company qualifying count
          const ranked = this.ranker.rank(companyCandidates, singleCompanyCriteria);
          this.logger.log(`SerpAPI page ${page} for "${company}": ${results.length} results, ${companyCandidates.length} raw, ${ranked.length} pass filters (per-company target: ${perCompanyTarget})`);

          if (ranked.length >= perCompanyTarget) {
            this.logger.log(`✓ Found ${ranked.length} qualifying candidates for "${company}" (target: ${perCompanyTarget}). Moving to next company.`);
            break;
          }
        } catch (err: any) {
          this.logger.error(`SerpAPI fetch error: ${err.message}`);
          throw err;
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
