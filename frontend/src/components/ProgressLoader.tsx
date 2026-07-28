import { ProgressStep } from '../types';

interface ProgressLoaderProps {
  steps: ProgressStep[];
}

export default function ProgressLoader({ steps }: ProgressLoaderProps) {
  return (
    <div className="mb-8">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <h2 className="text-lg font-bold text-gray-900 mb-5">AI Search in Progress</h2>
        
        <div className="space-y-3">
          {steps.filter(s => s.msg !== 'Done').map((step, idx) => {
            const isLast = idx === steps.length - 1 && step.msg !== 'Done';
            
            return (
              <div key={idx} className="flex items-center space-x-3 animate-fade-in">
                <span className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
                  {isLast ? (
                    <div className="w-4 h-4 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                  ) : (
                    <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path>
                    </svg>
                  )}
                </span>
                <span className={`text-sm font-medium ${isLast ? 'text-gray-900' : 'text-gray-500'}`}>
                  {step.msg}
                </span>
              </div>
            );
          })}
        </div>
        
        <div className="mt-6 space-y-3">
          <div className="bg-white p-4 rounded-lg border border-gray-100 flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full animate-shimmer flex-shrink-0"></div>
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-gray-200 rounded w-1/4 animate-shimmer"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2 animate-shimmer"></div>
            </div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-100 flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full animate-shimmer flex-shrink-0"></div>
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-gray-200 rounded w-1/3 animate-shimmer"></div>
              <div className="h-3 bg-gray-200 rounded w-2/5 animate-shimmer"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
