import { Candidate } from '../types';

interface MessagePreviewProps {
  candidate: Candidate;
  message: string;
  isApproved: boolean;
  onMessageChange: (msg: string) => void;
  onToggleApprove: (approved: boolean) => void;
  onCopyAndOpen: () => void;
}

export default function MessagePreview({ 
  candidate, 
  message, 
  isApproved, 
  onMessageChange, 
  onToggleApprove, 
  onCopyAndOpen 
}: MessagePreviewProps) {
  const getInitials = (name: string) => name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden mb-6">
      <div className="px-5 py-3.5 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-white border border-gray-300 flex items-center justify-center text-xs font-bold text-gray-600">
            {getInitials(candidate.name)}
          </div>
          <h3 className="font-semibold text-gray-800 text-sm">To: {candidate.name}</h3>
        </div>
        <div className="flex items-center space-x-3">
          <label className="flex items-center space-x-2 text-xs font-medium text-gray-700 cursor-pointer">
            <input 
              type="checkbox" 
              checked={isApproved}
              onChange={(e) => onToggleApprove(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4" 
            />
            <span>Approve</span>
          </label>
          <button 
            onClick={onCopyAndOpen}
            className="bg-white border border-gray-300 text-gray-700 px-3 py-1.5 rounded-md hover:bg-gray-50 transition flex items-center space-x-1.5 text-xs font-semibold shadow-sm"
          >
            <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"></path>
            </svg>
            <span>Copy & Send</span>
          </button>
        </div>
      </div>
      <div className="p-5">
        <textarea 
          value={message}
          onChange={(e) => onMessageChange(e.target.value)}
          className="w-full h-28 p-3 text-sm text-gray-700 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none resize-y" 
        />
      </div>
    </div>
  );
}
