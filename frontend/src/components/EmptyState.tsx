interface EmptyStateProps {
  suggestions: string[];
}

export default function EmptyState({ suggestions }: EmptyStateProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
      <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-gray-100">
        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
        </svg>
      </div>
      <h3 className="text-xl font-bold text-gray-900 mb-2">No profiles matched your filters</h3>
      <p className="text-gray-500 mb-6 text-sm">We scanned the top profiles but none met the stringent criteria.</p>
      
      <div className="bg-blue-50/50 rounded-xl p-5 inline-block text-left border border-blue-100">
        <h4 className="font-bold text-sm text-blue-900 mb-3 flex items-center">
          <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          Suggestions to expand your search:
        </h4>
        <ul className="space-y-2">
          {suggestions.map((s, i) => (
            <li key={i} className="flex items-start text-sm text-blue-800">
              <span className="mr-2">•</span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
