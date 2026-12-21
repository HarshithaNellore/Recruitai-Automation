export interface ScoreBreakdown {
  role: number;
  company: number;
  experience: number;
  skills: number;
  seniority: number;
}

export interface Candidate {
  id: number;
  name: string;
  role: string;
  company: string;
  linkedinUrl: string;
  location: string;
  snippet: string;
  skills: string[];
  matchScore: number;
  confidence: string;
  matchReasons: string[];
  scoreBreakdown: ScoreBreakdown;
  draftMessage?: string;
  url?: string;
}

export interface Criteria {
  role: string;
  companies: string[];
  location?: string;
  experience: string;
  minExp?: number;
  maxExp?: number;
  skills: string[];
}

export interface SearchResult {
  criteria: Criteria;
  candidates: Candidate[];
  suggestions: string[];
  shortfallMessage?: string;
  requestedCount?: number | null;
  totalFetched: number;
  totalAfterFilter: number;
  usedFallback?: boolean;
}

export interface AutonomousResult {
  status: string;
  criteria: Criteria;
  candidates: Candidate[];
  suggestions: string[];
  shortfallMessage?: string;
  requestedCount?: number | null;
  totalFetched?: number;
  totalAfterFilter?: number;
  usedFallback?: boolean;
}

export interface ProgressStep {
  step: number;
  msg: string;
  error?: string;
  result?: SearchResult | AutonomousResult;
}
