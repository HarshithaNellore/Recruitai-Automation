import { Controller, Post, Body, Res } from '@nestjs/common';
import { Response } from 'express';
import { SearchService } from './search.service';
import { PromptParserService } from './prompt-parser.service';
import { CandidateRankerService } from './candidate-ranker.service';
import { AutoCandidate } from '../shared/types';

@Controller('api')
export class SearchController {
  constructor(
    private readonly searchService: SearchService,
    private readonly promptParser: PromptParserService,
    private readonly ranker: CandidateRankerService,
  ) {}

  private async delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  @Post('search')
  async search(@Body('prompt') prompt: string, @Res() res: Response) {
    res.setHeader('Content-Type', 'application/x-ndjson');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const send = (data: any) => {
      res.write(JSON.stringify(data) + '\n');
    };

    try {
      // Step 1
      send({ step: 1, msg: 'Understanding your search query...' });
      const criteria = await this.promptParser.extractRequirements(prompt || '');
      await this.delay(500);

      // Step 2
      send({ step: 2, msg: 'Searching LinkedIn profiles...' });
      const rawCandidates = await this.searchService.fetchLinkedInCandidates(criteria);

      // Step 3
      send({ step: 3, msg: 'Applying role & company filters...' });
      await this.delay(500);

      // Step 4
      send({ step: 4, msg: 'Validating experience & ranking candidates...' });
      let ranked = this.ranker.rank(rawCandidates, criteria);
      if (criteria.count && criteria.count > 0) {
        ranked = ranked.slice(0, criteria.count);
      }

      // Step 5
      send({ step: 5, msg: 'Generating match explanations...' });
      let suggestions: string[] = [];
      if (ranked.length === 0) {
        suggestions = this.searchService.generateEmptySuggestions(criteria);
      } else if (criteria.count && ranked.length < criteria.count) {
        suggestions = this.searchService.generateEmptySuggestions(criteria);
      }
      await this.delay(500);

      // Build shortfall notice
      let shortfallMessage: string | undefined;
      if (criteria.count && ranked.length < criteria.count) {
        shortfallMessage = `You requested ${criteria.count} candidates, but only ${ranked.length} matching profile(s) were found for the given criteria. Try broadening your search.`;
      }

      // Final
      send({
        step: 6,
        msg: 'Done',
        result: {
          criteria: {
            role: criteria.role,
            companies: criteria.companies,
            location: criteria.location,
            experience: criteria.experienceDisplay,
            minExp: criteria.minExp,
            maxExp: criteria.maxExp,
            skills: criteria.skills,
          },
          candidates: ranked,
          suggestions,
          shortfallMessage,
          totalFetched: rawCandidates.length,
          totalAfterFilter: ranked.length,
          requestedCount: criteria.count || null,
          usedFallback: Boolean(criteria.usedFallback),
        },
      });
      res.end();
    } catch (err: any) {
      console.error('Search error:', err);
      try {
        send({ step: -1, msg: 'Error', error: err?.message || 'Search failed. Please try again.' });
      } catch (_) { /* response may already be closed */ }
      res.end();
    }
  }

  @Post('autonomous')
  async autonomous(@Body('prompt') prompt: string, @Res() res: Response) {
    res.setHeader('Content-Type', 'application/x-ndjson');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const send = (data: any) => {
      res.write(JSON.stringify(data) + '\n');
    };

    try {
      send({ step: 1, msg: 'Understanding your search query...' });
      const criteria = await this.promptParser.extractRequirements(prompt || '');
      await this.delay(500);

      send({ step: 2, msg: 'Searching LinkedIn profiles...' });
      const rawCandidates = await this.searchService.fetchLinkedInCandidates(criteria);

      send({ step: 3, msg: 'Filtering & Ranking...' });
      let ranked = this.ranker.rank(rawCandidates, criteria);
      if (criteria.count && criteria.count > 0) {
        ranked = ranked.slice(0, criteria.count);
      }
      await this.delay(500);

      send({ step: 4, msg: 'Done' });
      
      let suggestions: string[] = [];
      if (ranked.length === 0) {
        suggestions = this.searchService.generateEmptySuggestions(criteria);
      } else if (criteria.count && ranked.length < criteria.count) {
        suggestions = this.searchService.generateEmptySuggestions(criteria);
      }

      let shortfallMessage: string | undefined;
      if (criteria.count && ranked.length < criteria.count) {
        shortfallMessage = `You requested ${criteria.count} candidates, but only ${ranked.length} matching profile(s) were found for the given criteria. Try broadening your search.`;
      }
      
      send({
        step: 5,
        msg: 'Done',
        result: {
          criteria: {
            role: criteria.role,
            companies: criteria.companies,
            location: criteria.location,
            experience: criteria.experienceDisplay,
            minExp: criteria.minExp,
            maxExp: criteria.maxExp,
            skills: criteria.skills || [],
          },
          candidates: ranked,
          suggestions,
          shortfallMessage,
          totalFetched: rawCandidates.length,
          totalAfterFilter: ranked.length,
          requestedCount: criteria.count || null,
          usedFallback: Boolean(criteria.usedFallback),
        },
      });
      res.end();
    } catch (err: any) {
      console.error('Autonomous error:', err);
      try {
        send({ step: -1, msg: 'Error', error: err?.message || 'Search failed. Please try again.' });
      } catch (_) { /* response may already be closed */ }
      res.end();
    }
  }
}
