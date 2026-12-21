// ============================================================================
// Shared TypeScript interfaces for RecruitAI
// ============================================================================

export interface SearchCriteria {
  searchTerm: string;
  role: string;
  roleFamily: string[];
  companies: string[];
  location?: string;
  minExp: number;
  maxExp: number;
  skills: string[];
  experienceDisplay: string;
  count?: number;
  usedFallback?: boolean;
}

export interface RawCandidate {
  id: number;
  name: string;
  role: string;
  company: string;
  linkedinUrl: string;
  location: string;
  snippet: string;
  skills: string[];
}

export interface ScoreBreakdown {
  role: number;
  company: number;
  experience: number;
  skills: number;
  seniority: number;
}

export interface RankedCandidate extends RawCandidate {
  matchScore: number;
  confidence: string;
  matchReasons: string[];
  scoreBreakdown: ScoreBreakdown;
}

export interface AutoCandidate extends RankedCandidate {
  draftMessage: string;
  url?: string;
}

export interface SearchResult {
  criteria: {
    role: string;
    companies: string[];
    location?: string;
    experience: string;
    minExp?: number;
    maxExp?: number;
    skills: string[];
  };
  candidates: RankedCandidate[];
  suggestions: string[];
  totalFetched: number;
  totalAfterFilter: number;
}

export interface AutonomousResult {
  status: string;
  criteria: {
    role: string;
    companies: string[];
    location?: string;
    experience: string;
    skills: string[];
  };
  candidates: AutoCandidate[];
  suggestions: string[];
}

export interface ProgressStep {
  step: number;
  msg: string;
  result?: SearchResult | AutonomousResult;
}

export interface GenerateMessageDto {
  candidate: {
    name: string;
    company?: string;
  };
  role: string;
}

export interface SendCampaignDto {
  candidateIds: number[];
  messages: string[];
}
