import { useState } from 'react';

interface SearchBarProps {
  onAutonomous: (prompt: string) => void;
  disabled?: boolean;
}

export default function SearchBar({ onAutonomous, disabled }: SearchBarProps) {
  const [prompt, setPrompt] = useState('');

  const quickPrompts = [
    'Java Developer with 3+ years at Amazon',
    'Frontend Engineer 2-4 years at Microsoft',
    'Senior Backend Developer',
    'Data Scientist 4+ Yrs',
    'AI/ML Engineer at Google with 5+ years',
  ];

  return (
    <div className="bg-white/70 backdrop-blur-xl p-6 rounded-2xl shadow-lg border border-white/40 mb-8">
      <h2 className="text-lg font-bold text-gray-900 mb-1">What are you looking for?</h2>
      <p className="text-gray-500 mb-4 text-sm">Describe the ideal candidate in plain English.</p>
      
      <div className="mb-4">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. Find me a Senior AI Engineer at Google with 8+ years of experience skilled in PyTorch"
          className="w-full h-24 p-4 text-sm text-gray-800 bg-white/60 border border-gray-200 rounded-xl ai-glow focus:outline-none resize-none transition-all duration-300"
          disabled={disabled}
        />
      </div>
      
      <div className="flex flex-wrap gap-2 mb-6">
        <span className="text-[11px] font-semibold text-gray-400 mt-1.5 uppercase tracking-wider">Quick Try:</span>
        {quickPrompts.map((p, i) => (
          <button 
            key={i}
            onClick={() => setPrompt(p)}
            disabled={disabled}
            className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs px-3 py-1.5 rounded-full transition font-medium disabled:opacity-50"
          >
            ⚡ {p.replace(' with ', ' ').replace(' years', 'yrs').replace(' at ', ' @ ').substring(0, 30)}{p.length > 30 ? '...' : ''}
          </button>
        ))}
      </div>

      <div className="flex space-x-4 border-t border-gray-100 pt-5">
        <button 
          onClick={() => {
            if (prompt.trim()) {
              onAutonomous(prompt);
              setPrompt('');
            }
          }}
          disabled={disabled || !prompt.trim()}
          className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 bg-[length:200%_auto] text-white px-6 py-2.5 rounded-xl hover:bg-[position:right_center] transition-all duration-500 font-semibold shadow-md hover:shadow-indigo-500/30 text-sm flex items-center space-x-2 disabled:opacity-50 border border-indigo-400/30"
        >
          <svg className="w-4 h-4 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"></path>
          </svg>
          <span>Start AI Auto-Sourcing</span>
        </button>
      </div>
    </div>
  );
}
