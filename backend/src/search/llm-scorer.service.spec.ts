import { LlmScorerService } from './llm-scorer.service';
import { CandidateRankerService } from './candidate-ranker.service';
import { GroqService } from '../shared/groq.service';
import { RawCandidate, SearchCriteria } from '../shared/types';

const criteria: SearchCriteria = {
  searchTerm: 'Backend Developer',
  role: 'Backend Developer',
  roleFamily: ['backend developer', 'backend engineer'],
  companies: ['Amazon'],
  minExp: 4,
  maxExp: 99,
  skills: ['python'],
  experienceDisplay: '4+ years',
};

const candidate: RawCandidate = {
  id: 1,
  name: 'Alice Smith',
  role: 'Backend Developer',
  company: 'Amazon',
  linkedinUrl: 'https://www.linkedin.com/in/alice-smith',
  location: 'Hyderabad',
  snippet: 'Backend Developer at Amazon · 2021 - Present. 6 years experience in Python.',
  skills: ['Python', 'Docker'],
};

describe('LlmScorerService', () => {
  let mockGroq: { isConfigured: jest.Mock; chatCompletion: jest.Mock };
  let scorer: LlmScorerService;

  beforeEach(() => {
    mockGroq = {
      isConfigured: jest.fn().mockReturnValue(true),
      chatCompletion: jest.fn(),
    };
    scorer = new LlmScorerService(
      mockGroq as unknown as GroqService,
      new CandidateRankerService(),
    );
  });

  describe('item 1: per-skill assessment', () => {
    const multiSkillCriteria: SearchCriteria = {
      ...criteria,
      skills: ['python', 'aws'],
    };

    it('marks skills as "met" and label as "match" only when all required skills are met with valid quotes', async () => {
      const multiSkillCandidate: RawCandidate = {
        ...candidate,
        snippet: 'Backend Developer at Amazon · 2021 - Present. 6 years experience in Python and AWS.',
      };

      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: true,
          role: { status: 'met', quote: 'Backend Developer' },
          company_current: { status: 'met', quote: 'Amazon · 2021 - Present' },
          experience: { status: 'met', quote: '6 years experience' },
          skills: [
            { skill: 'python', status: 'met', quote: 'Python' },
            { skill: 'aws', status: 'met', quote: 'AWS' },
          ],
        }),
      );

      const res = await scorer.scoreCandidate(multiSkillCandidate, multiSkillCriteria);
      expect(res.criteriaResults.skills.status).toBe('met');
      expect(res.label).toBe('match');
    });

    it('returns "partial" when one required skill is met and another is not_met', async () => {
      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: true,
          role: { status: 'met', quote: 'Backend Developer' },
          company_current: { status: 'met', quote: 'Amazon · 2021 - Present' },
          experience: { status: 'met', quote: '6 years experience' },
          skills: [
            { skill: 'python', status: 'met', quote: 'Python' },
            { skill: 'aws', status: 'not_met', quote: 'Backend Developer at Amazon' },
          ],
        }),
      );

      const res = await scorer.scoreCandidate(candidate, multiSkillCriteria);
      expect(res.criteriaResults.skills.status).toBe('not_met');
      expect(res.label).toBe('partial');
    });
  });

  describe('item 2: code sets the label deterministically', () => {
    it('returns "match" when is_person_profile is true and all 4 criteria are met with valid quotes', async () => {
      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: true,
          role: { status: 'met', quote: 'Backend Developer' },
          company_current: { status: 'met', quote: 'Amazon · 2021 - Present' },
          experience: { status: 'met', quote: '6 years experience' },
          skills: [{ skill: 'python', status: 'met', quote: 'Python' }],
        }),
      );

      const res = await scorer.scoreCandidate(candidate, criteria);
      expect(res.usedFallback).toBe(false);
      expect(res.label).toBe('match');
    });

    it('returns "reject" when is_person_profile is false', async () => {
      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: false,
          role: { status: 'met', quote: 'Backend Developer' },
          company_current: { status: 'met', quote: 'Amazon' },
          experience: { status: 'met', quote: '6 years experience' },
          skills: [{ skill: 'python', status: 'met', quote: 'Python' }],
        }),
      );

      const res = await scorer.scoreCandidate(candidate, criteria);
      expect(res.usedFallback).toBe(false);
      expect(res.label).toBe('reject');
    });

    it('returns "reject" when role is not_met', async () => {
      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: true,
          role: { status: 'not_met', quote: 'Backend Developer' },
          company_current: { status: 'met', quote: 'Amazon' },
          experience: { status: 'met', quote: '6 years experience' },
          skills: [{ skill: 'python', status: 'met', quote: 'Python' }],
        }),
      );

      const res = await scorer.scoreCandidate(candidate, criteria);
      expect(res.usedFallback).toBe(false);
      expect(res.label).toBe('reject');
    });

    it('returns "partial" when role is met and person is true, but another criterion is not_met or unknown', async () => {
      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: true,
          role: { status: 'met', quote: 'Backend Developer' },
          company_current: { status: 'not_met', quote: 'Amazon' },
          experience: { status: 'met', quote: '6 years experience' },
          skills: [{ skill: 'python', status: 'met', quote: 'Python' }],
        }),
      );

      const res = await scorer.scoreCandidate(candidate, criteria);
      expect(res.usedFallback).toBe(false);
      expect(res.label).toBe('partial');
    });
  });

  describe('item 3: non-/in/ URL guard', () => {
    it('rejects in code without calling Groq when linkedinUrl does not contain /in/', async () => {
      const companyPage: RawCandidate = {
        ...candidate,
        linkedinUrl: 'https://www.linkedin.com/company/amazon',
      };

      const res = await scorer.scoreCandidate(companyPage, criteria);
      expect(res.label).toBe('reject');
      expect(res.usedFallback).toBe(false);
      expect(mockGroq.chatCompletion).not.toHaveBeenCalled();
    });
  });

  describe('item 4: quote verification against title and snippet only', () => {
    it('treats an item as unknown when its quote is not found in title or snippet', async () => {
      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: true,
          role: { status: 'met', quote: 'Backend Developer' },
          company_current: { status: 'met', quote: 'Amazon · 2021 - Present' },
          experience: { status: 'met', quote: '12 years experience' },
          skills: [{ skill: 'python', status: 'met', quote: 'Python' }],
        }),
      );

      const res = await scorer.scoreCandidate(candidate, criteria);
      expect(res.usedFallback).toBe(false);
      expect(res.criteriaResults.experience.status).toBe('unknown');
      expect(res.criteriaResults.experience.quote).toBe('');
      expect(res.label).toBe('partial');
    });

    it('treats a skill quote as unknown if it only appears in candidate.skills and not in title or snippet', async () => {
      const dockerCriteria: SearchCriteria = {
        ...criteria,
        skills: ['docker'],
      };

      mockGroq.chatCompletion.mockResolvedValueOnce(
        JSON.stringify({
          is_person_profile: true,
          role: { status: 'met', quote: 'Backend Developer' },
          company_current: { status: 'met', quote: 'Amazon · 2021 - Present' },
          experience: { status: 'met', quote: '6 years experience' },
          skills: [{ skill: 'docker', status: 'met', quote: 'Docker' }],
        }),
      );

      const res = await scorer.scoreCandidate(candidate, dockerCriteria);
      expect(res.criteriaResults.skills.status).toBe('unknown');
      expect(res.label).toBe('partial');
    });
  });

  describe('item 5: fallback to rule ranker', () => {
    it('falls back to the rule ranker when Groq call fails', async () => {
      mockGroq.chatCompletion.mockRejectedValueOnce(new Error('Groq API 500: Internal error'));

      const res = await scorer.scoreCandidate(candidate, criteria);
      expect(res.usedFallback).toBe(true);
      expect(res.label).toBe('match');
      expect(res.ruleScore).toBeGreaterThanOrEqual(85);
    });

    it('falls back to the rule ranker when Groq returns invalid JSON', async () => {
      mockGroq.chatCompletion.mockResolvedValueOnce('not valid json {{{');

      const res = await scorer.scoreCandidate(candidate, criteria);
      expect(res.usedFallback).toBe(true);
      expect(res.label).toBe('match');
      expect(res.ruleScore).toBeGreaterThanOrEqual(85);
    });
  });
});
