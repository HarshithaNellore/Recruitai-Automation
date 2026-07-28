interface CampaignStatusProps {
  mode: 'success' | 'error' | 'auto';
  count?: number;
  message?: string;
  autoHtml?: React.ReactNode;
}

export default function CampaignStatus({ mode, count, message, autoHtml }: CampaignStatusProps) {
  if (mode === 'error') {
    return (
      <div className="mt-8 p-6 bg-white border border-gray-200 rounded-xl shadow-sm text-center">
        <div className="text-red-500 font-semibold text-sm">{message || 'An error occurred'}</div>
      </div>
    );
  }

  if (mode === 'auto') {
    return (
      <div className="mt-8 p-6 bg-white border border-gray-200 rounded-xl shadow-sm text-center">
        <div className="w-14 h-14 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
          <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
          </svg>
        </div>
        <div className="text-center font-bold text-lg text-gray-900 mb-1">AI Auto-Sourcing Complete</div>
        <div className="text-sm text-gray-600 mb-6">Found {count} top candidates matching your criteria:</div>
        <div className="max-w-3xl mx-auto">
          {autoHtml}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 p-6 bg-white border border-gray-200 rounded-xl shadow-sm text-center">
      <div className="w-14 h-14 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-3">
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
        </svg>
      </div>
      <h3 className="text-xl font-bold text-gray-900 mb-1">Campaign Queued</h3>
      <p className="text-sm text-gray-600">Background automation is now running for {count} approved candidates.</p>
    </div>
  );
}
