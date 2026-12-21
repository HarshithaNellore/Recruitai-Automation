import { CandidateRankerService } from './candidate-ranker.service';
import { RawCandidate, SearchCriteria } from '../shared/types';

const baseCriteria: SearchCriteria = {
  searchTerm: 'Backend Developer',
  role: 'Backend Developer',
  roleFamily: ['backend developer', 'backend engineer'],
  companies: [],
  minExp: 0,
  maxExp: 99,
  skills: [],
  experienceDisplay: 'Any',
};

const makeCandidate = (overrides: Partial<RawCandidate>): RawCandidate => ({
  id: 1,
  name: 'Alice Smith',
  role: 'Backend Developer',
  company: 'Acme',
  linkedinUrl: 'https://www.linkedin.com/in/alice-smith',
  location: 'Hyderabad',
  snippet: '',
  skills: [],
  ...overrides,
});

describe('CandidateRankerService', () => {
  let ranker: CandidateRankerService;

  beforeEach(() => {
    ranker = new CandidateRankerService();
  });

  it('1. matches skills as whole words so "go" does not match "Fargo" or "MongoDB"', () => {
    const criteria: SearchCriteria = {
      ...baseCriteria,
      skills: ['go'],
    };

    const nonMatch = makeCandidate({
      id: 1,
      name: 'Bob Jones',
      snippet: 'Worked at Wells Fargo using MongoDB and Python.',
    });
    const exactMatch = makeCandidate({
      id: 2,
      name: 'Carol Lee',
      snippet: 'Backend engineer building microservices with Go and PostgreSQL.',
    });

    const ranked = ranker.rank([nonMatch, exactMatch], criteria);
    const bob = ranked.find(c => c.id === 1)!;
    const carol = ranked.find(c => c.id === 2)!;

    expect(bob.scoreBreakdown.skills).toBe(0);
    expect(bob.matchReasons.some(r => r.includes('Missing go'))).toBe(true);
    expect(carol.scoreBreakdown.skills).toBe(15);
    expect(carol.matchReasons.some(r => r.includes('Skills: go'))).toBe(true);
  });

  it('2. does not treat a single job duration or seniority title as total experience; uses explicit statements only', () => {
    const criteria: SearchCriteria = {
      ...baseCriteria,
      minExp: 5,
      maxExp: 99,
      experienceDisplay: '5+ years',
    };

    const singleJobDuration = makeCandidate({
      id: 1,
      name: 'Dan Brown',
      role: 'Senior Backend Developer',
      snippet: 'Senior Backend Developer at Acme (2 years).',
    });
    const explicitExp = makeCandidate({
      id: 2,
      name: 'Eve Adams',
      role: 'Backend Developer',
      snippet: '10 years experience in distributed backend systems.',
    });

    const ranked = ranker.rank([singleJobDuration, explicitExp], criteria);
    const dan = ranked.find(c => c.id === 1)!;
    const eve = ranked.find(c => c.id === 2)!;

    expect(dan.matchReasons.some(r => r.includes('Experience: Unknown'))).toBe(true);
    expect(eve.matchReasons.some(r => r.includes('Experience: ~10 years'))).toBe(true);
  });

  it('3. labels required company with end date and no Present as "May have left" and ranks below confirmed current employees', () => {
    const criteria: SearchCriteria = {
      ...baseCriteria,
      companies: ['Amazon'],
    };

    const mayHaveLeft = makeCandidate({
      id: 1,
      name: 'Frank Miller',
      company: 'Amazon',
      snippet: 'Backend Developer at Amazon (2019 - 2022). 6 years experience.',
    });
    const currentEmployee = makeCandidate({
      id: 2,
      name: 'Grace Hopper',
      company: 'Amazon',
      snippet: 'Backend Developer at Amazon · 2021 - Present. 6 years experience.',
    });

    const ranked = ranker.rank([mayHaveLeft, currentEmployee], criteria);
    expect(ranked.map(c => c.id)).toEqual([2, 1]);
    expect(ranked[1].matchReasons.some(r => r.includes('May have left'))).toBe(true);
    expect(ranked[0].matchReasons.some(r => r.includes('May have left'))).toBe(false);
  });

  it('4. ranks candidates who fail the experience requirement below those who meet it or are unknown', () => {
    const criteria: SearchCriteria = {
      ...baseCriteria,
      minExp: 5,
      maxExp: 99,
      experienceDisplay: '5+ years',
      skills: ['python', 'aws'],
    };

    const failsExpButHighSkills = makeCandidate({
      id: 1,
      name: 'Henry Ford',
      role: 'Backend Developer',
      snippet: '2 years experience. Expert in Python and AWS.',
    });
    const unknownExp = makeCandidate({
      id: 2,
      name: 'Ivy Chen',
      role: 'Backend Developer',
      snippet: 'Building backend services.',
    });
    const meetsExp = makeCandidate({
      id: 3,
      name: 'Jack Ma',
      role: 'Backend Developer',
      snippet: '7 years experience in backend architecture.',
    });

    const ranked = ranker.rank([failsExpButHighSkills, unknownExp, meetsExp], criteria);
    expect(ranked.map(c => c.id)).toEqual([3, 2, 1]);
  });

  it('extracts experience from phrases with intervening words like "9 years of professional IT experience"', () => {
    const criteria: SearchCriteria = {
      ...baseCriteria,
      minExp: 5,
      maxExp: 99,
      experienceDisplay: '5+ years',
    };

    const candidate = makeCandidate({
      id: 1,
      name: 'Kiran Rao',
      snippet: '9 years of professional IT experience in backend engineering.',
    });

    const ranked = ranker.rank([candidate], criteria);
    expect(ranked[0].matchReasons.some(r => r.includes('Experience: ~9 years'))).toBe(true);
  });

  it('does not mark "May have left" from an education date range or another employer\'s dates', () => {
    const criteria: SearchCriteria = {
      ...baseCriteria,
      companies: ['Amazon'],
    };

    const withEducationDates = makeCandidate({
      id: 1,
      name: 'Neha Verma',
      company: 'Amazon',
      snippet: 'Backend Developer at Amazon. Education: B.Tech Computer Science, IIT Delhi (2015 - 2019).',
    });

    const withOtherEmployerDates = makeCandidate({
      id: 2,
      name: 'Rohan Das',
      company: 'Amazon',
      snippet: 'Backend Developer at Amazon. Software Engineer at Infosys (2018 - 2021).',
    });

    const ranked = ranker.rank([withEducationDates, withOtherEmployerDates], criteria);
    expect(ranked).toHaveLength(2);
    expect(ranked[0].matchReasons.some(r => r.includes('May have left'))).toBe(false);
    expect(ranked[1].matchReasons.some(r => r.includes('May have left'))).toBe(false);
  });
});
