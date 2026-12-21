import { Criteria } from '../types';

export default function FilterBanner({ criteria }: { criteria: Criteria }) {
  if (!criteria) return null;

  return (
    <div className="mb-5">
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">Active Filters:</span>
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-blue-800 border border-blue-200 shadow-sm">
            <span className="mr-1.5">💼</span>Role: <span className="ml-1 font-bold">{criteria.role}</span>
          </span>
          
          {criteria.companies && criteria.companies.length > 0 && (
            <>
              <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-blue-800 border border-blue-200 shadow-sm">
                <span className="mr-1.5">🏢</span>Company: <span className="ml-1 font-bold">{criteria.companies.join(', ')}</span>
              </span>
              <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-blue-800 border border-blue-200 shadow-sm">
                <span className="mr-1.5">✓</span>Filter: <span className="ml-1 font-bold">Current Employees Only</span>
              </span>
            </>
          )}
          
          {criteria.location && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-blue-800 border border-blue-200 shadow-sm">
              <span className="mr-1.5">📍</span>Location: <span className="ml-1 font-bold">{criteria.location}</span>
            </span>
          )}

          <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-blue-800 border border-blue-200 shadow-sm">
            <span className="mr-1.5">📅</span>Experience: <span className="ml-1 font-bold">{criteria.experience}</span>
          </span>
          
          {criteria.skills && criteria.skills.length > 0 && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-blue-800 border border-blue-200 shadow-sm">
              <span className="mr-1.5">🛠</span>Skills: <span className="ml-1 font-bold">{criteria.skills.join(', ')}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
