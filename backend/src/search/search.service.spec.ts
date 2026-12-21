import { SearchService } from './search.service';
import { CandidateRankerService } from './candidate-ranker.service';
import { SearchCriteria } from '../shared/types';

describe('SearchService', () => {
  const criteria: SearchCriteria = {
    searchTerm: 'Backend Developer',
    role: 'Backend Developer',
    roleFamily: ['backend developer'],
    companies: [],
    minExp: 0,
    maxExp: 99,
    skills: [],
    experienceDisplay: 'Any',
  };

  afterEach(() => {
    jest.restoreAllMocks();
    delete process.env.SERPAPI_KEY;
  });

  it('extracts skills as whole words so "go" does not match "Fargo" or "MongoDB"', async () => {
    process.env.SERPAPI_KEY = 'test-key';
    const service = new SearchService(new CandidateRankerService());

    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          organic_results: [
            {
              title: 'Bob Jones - Backend Developer - Wells Fargo',
              link: 'https://www.linkedin.com/in/bob-jones',
              snippet: 'Software engineer at Wells Fargo using MongoDB and Python.',
            },
            {
              title: 'Carol Lee - Backend Developer - Stripe',
              link: 'https://www.linkedin.com/in/carol-lee',
              snippet: 'Backend developer experienced in Go and Docker.',
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ organic_results: [] }),
      } as Response);

    const candidates = await service.fetchLinkedInCandidates(criteria);
    expect(candidates).toHaveLength(2);
    expect(candidates[0].skills).not.toContain('Go');
    expect(candidates[0].skills).toContain('Python');
    expect(candidates[1].skills).toContain('Go');
  });

  it('throws SerpAPI key/quota errors instead of returning empty results', async () => {
    process.env.SERPAPI_KEY = 'bad-key';
    const service = new SearchService(new CandidateRankerService());

    jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => 'Invalid API key',
    } as Response);

    await expect(service.fetchLinkedInCandidates(criteria)).rejects.toThrow(
      'SerpAPI error (401): Invalid API key',
    );
  });

  it('treats "Google hasn\'t returned any results for this query." as 0 results and continues to other companies', async () => {
    process.env.SERPAPI_KEY = 'test-key';
    const service = new SearchService(new CandidateRankerService());

    const multiCompanyCriteria: SearchCriteria = {
      ...criteria,
      companies: ['UnknownCorp', 'Stripe'],
    };

    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          error: "Google hasn't returned any results for this query.",
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          organic_results: [
            {
              title: 'Carol Lee - Backend Developer - Stripe',
              link: 'https://www.linkedin.com/in/carol-lee',
              snippet: 'Backend developer at Stripe.',
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ organic_results: [] }),
      } as Response);

    const candidates = await service.fetchLinkedInCandidates(multiCompanyCriteria);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].company).toBe('Stripe');
  });
});
