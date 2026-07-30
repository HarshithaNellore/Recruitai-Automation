import { Candidate } from '../types';
import CandidateCard from './CandidateCard';
import EmptyState from './EmptyState';

interface CandidateListProps {
  candidates: Candidate[];
  suggestions: string[];
  totalFetched: number;
  totalAfterFilter: number;
  shortfallMessage?: string;
  onGenerateMessages: () => void;
  isGenerating?: boolean;
}

export default function CandidateList({ candidates, suggestions, totalFetched, totalAfterFilter, shortfallMessage, onGenerateMessages, isGenerating = false }: CandidateListProps) {
  return (
    <div className="mb-8">
      <div className="flex justify-between items-end mb-4 pb-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Candidates Found</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Scanned {totalFetched} profiles · {totalAfterFilter} passed all filters
          </p>
        </div>
        <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1.5 rounded-full">
          {candidates.length} profiles
        </span>
      </div>

      {shortfallMessage && (
        <div className="mb-4 p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-3">
          <span className="text-amber-500 text-xl mt-0.5">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">{shortfallMessage}</p>
            {suggestions && suggestions.length > 0 && (
              <ul className="mt-2 text-xs text-amber-700 list-disc list-inside space-y-1">
                {suggestions.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            )}
          </div>
        </div>
      )}
      
      <div className="space-y-4 mb-8">
        {candidates.length === 0 ? (
          <EmptyState suggestions={suggestions} />
        ) : (
          candidates.map((c, idx) => <CandidateCard key={c.id} candidate={c} index={idx} />)
        )}
      </div>
      
      {candidates.length > 0 && (
        <div className="flex justify-end">
          <button 
            onClick={onGenerateMessages}
            disabled={isGenerating}
            className={`flex items-center justify-center px-8 py-3 rounded-lg font-semibold shadow-sm text-sm transition ${
              isGenerating ? 'bg-blue-400 text-white cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isGenerating ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating Messages...
              </>
            ) : (
              'Generate Outreach Messages →'
            )}
          </button>
        </div>
      )}
    </div>
  );
}
