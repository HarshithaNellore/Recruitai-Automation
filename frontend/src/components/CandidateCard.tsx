import { Candidate } from '../types';

export default function CandidateCard({ candidate: c, index = 0 }: { candidate: Candidate, index?: number }) {
  const getScoreColor = (score: number) => {
    if (score >= 85) return 'bg-green-50 text-green-700 border-green-400';
    if (score >= 70) return 'bg-blue-50 text-blue-700 border-blue-400';
    if (score >= 50) return 'bg-yellow-50 text-yellow-700 border-yellow-400';
    return 'bg-red-50 text-red-700 border-red-400';
  };

  const getConfidenceColor = (confidence: string) => {
    if (confidence === 'Excellent Match') return 'bg-green-100 text-green-800 border-green-200';
    if (confidence === 'Strong Match') return 'bg-green-50 text-green-700 border-green-200';
    if (confidence === 'Good Match') return 'bg-blue-50 text-blue-700 border-blue-200';
    if (confidence === 'Partial Match') return 'bg-yellow-50 text-yellow-700 border-yellow-200';
    return 'bg-red-50 text-red-700 border-red-200';
  };

  const scoreRingClass = `score-ring border-[3px] ${getScoreColor(c.matchScore)}`;
  const snippet = c.snippet ? (c.snippet.length > 160 ? c.snippet.substring(0, 160) + '...' : c.snippet) : '';

  const staggerClass = `stagger-${Math.min(index + 1, 5)}`;

  return (
    <div className={`candidate-card bg-white/60 backdrop-blur-md border border-white/40 rounded-xl p-5 mb-4 shadow-sm ${staggerClass}`}>
      <div className="flex items-start space-x-4">
        <div className={scoreRingClass}>
          {c.matchScore}%
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between mb-1">
            <div>
              <h3 className="font-bold text-gray-900">{c.name}</h3>
              <p className="text-sm text-gray-600 font-medium">
                {c.role}{c.company && c.company !== 'Unknown' ? ` · ${c.company}` : ''}
              </p>
            </div>
            <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full border ${getConfidenceColor(c.confidence)} flex-shrink-0 ml-3`}>
              {c.confidence || 'Match'}
            </span>
          </div>
          
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-700">
              <svg className="w-3 h-3 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
              </svg>
              {c.role || '—'}
            </span>
            {c.company && c.company !== 'Unknown' && c.company !== '—' && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-700">
                <svg className="w-3 h-3 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path>
                </svg>
                {c.company}
              </span>
            )}
            {c.location && c.location !== 'Unknown' && c.location !== '—' && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-700">
                <svg className="w-3 h-3 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                </svg>
                {c.location}
              </span>
            )}
          </div>
          
          <div className="mt-3 flex flex-wrap gap-1.5">
            {c.skills && c.skills.length > 0 ? (
              c.skills.slice(0, 6).map(s => (
                <span key={s} className="skill-badge bg-gray-50 text-gray-700 border-gray-200">{s}</span>
              ))
            ) : (
              <span className="text-xs text-gray-400 italic">No skills detected</span>
            )}
          </div>
          
          {snippet && (
            <p className="text-xs text-gray-500 mt-3 leading-relaxed border-l-2 border-gray-200 pl-3 italic">
              {snippet}
            </p>
          )}
          
          <div className="mt-4 bg-gray-50 rounded-lg p-3.5 border border-gray-100">
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">Match Explanation</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
              {c.matchReasons && c.matchReasons.map((r, i) => {
                let icon = '△';
                let cls = 'text-gray-600';
                if (r.startsWith('✓')) { icon = '✓'; cls = 'text-green-600'; }
                else if (r.startsWith('✗')) { icon = '✗'; cls = 'text-red-500'; }
                else { icon = '△'; cls = 'text-yellow-600'; }
                return (
                  <div key={i} className={`flex items-start space-x-2 text-xs ${cls}`}>
                    <span className="font-bold flex-shrink-0">{icon}</span>
                    <span>{r.substring(2)}</span>
                  </div>
                );
              })}
            </div>
          </div>
          
          {c.linkedinUrl && (
            <div className="mt-3 flex justify-end">
              <a href={c.linkedinUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-800 text-xs font-semibold inline-flex items-center space-x-1 mt-3">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
                <span>View Profile</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
