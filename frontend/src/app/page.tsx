'use client';

import { useState, useRef } from 'react';
import Header from '@/components/Header';
import SearchBar from '@/components/SearchBar';
import ProgressLoader from '@/components/ProgressLoader';
import FilterBanner from '@/components/FilterBanner';
import CandidateList from '@/components/CandidateList';
import MessagePreview from '@/components/MessagePreview';
import Toast from '@/components/Toast';
import { ProgressStep, AutonomousResult, SearchResult, Candidate } from '@/types';
import { runAutonomous, generateMessagesViaLLM } from '@/lib/api';

export default function Home() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [progressSteps, setProgressSteps] = useState<ProgressStep[]>([]);
  
  const [autoResult, setAutoResult] = useState<AutonomousResult | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  
  const [messages, setMessages] = useState<Record<number, string>>({});
  const [messagesFallback, setMessagesFallback] = useState(false);
  const [approvedIds, setApprovedIds] = useState<Set<number>>(new Set());
  
  const [toast, setToast] = useState({ show: false, message: '' });

  const resetState = () => {
    setStep(1);
    setLoading(true);
    setProgressSteps([]);
    setAutoResult(null);
    setSearchError(null);
    setMessages({});
    setMessagesFallback(false);
    setApprovedIds(new Set());
  };

  const handleAutonomous = async (prompt: string) => {
    resetState();
    try {
      let streamError: string | null = null;
      const result = await runAutonomous(prompt, (s) => {
        setProgressSteps(prev => [...prev, s]);
        if (s.error || s.step === -1) {
          streamError = s.error || 'Search failed. Please try again.';
          setSearchError(streamError);
        }
      });
      if (result) {
        setAutoResult(result);
        setStep(2);
      } else if (!streamError) {
        setSearchError('Search failed. Please try again.');
      }
    } catch (e) {
      console.error('Search failed:', e);
      setSearchError('Search failed. Please try again.');
    }
    setLoading(false);
  };

  const handleGenerateMessages = async () => {
    if (!autoResult) return;
    setLoading(true);
    try {
      const { messages: llmMessages, usedFallback } = await generateMessagesViaLLM(
        autoResult.candidates,
        autoResult.criteria.role,
      );
      
      const newMsgs: Record<number, string> = {};
      const newApproved = new Set<number>();
      let usedAnyFallback = usedFallback;
      
      for (const candidate of autoResult.candidates) {
        const llmMsg = llmMessages.find(m => m.name === candidate.name);
        if (!llmMsg?.message) {
          usedAnyFallback = true;
        }
        newMsgs[candidate.id] = llmMsg?.message || `Hi ${candidate.name}, I was impressed by your experience as a ${candidate.role}. Would you be open to discussing an exciting opportunity?`;
        newApproved.add(candidate.id);
      }
      
      setMessages(newMsgs);
      setMessagesFallback(usedAnyFallback);
      setApprovedIds(newApproved);
      setStep(3);
    } catch (e) {
      console.error('Message generation failed:', e);
      showToast('Failed to generate messages. Please try again.');
    }
    setLoading(false);
  };

  const showToast = (message: string) => {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: '' }), 3000);
  };

  const handleCopyAndOpen = (linkedinUrl: string, msg: string) => {
    navigator.clipboard.writeText(msg);
    showToast('Message copied to clipboard');
    if (linkedinUrl) {
      window.open(linkedinUrl, '_blank');
    }
  };

  return (
    <div className="min-h-screen premium-bg text-gray-900 font-sans selection:bg-indigo-100 pb-20">
      <Header />
      
      <main className="max-w-5xl mx-auto mt-12 px-6">
        {step >= 1 && (
          <div className="mb-8">
            <SearchBar 
              onAutonomous={handleAutonomous} 
              disabled={loading} 
            />
          </div>
        )}
        
        {loading && progressSteps.length > 0 && (
          <ProgressLoader steps={progressSteps} />
        )}

        {searchError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-300 rounded-xl flex items-start gap-3">
            <span className="text-red-500 text-xl mt-0.5">❌</span>
            <p className="text-sm font-medium text-red-800">{searchError}</p>
          </div>
        )}
        
        {step === 2 && autoResult && (
          <div className="animate-fade-in">
            {autoResult.usedFallback && (
              <div className="mb-4 p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-3">
                <span className="text-amber-500 text-xl mt-0.5">⚠️</span>
                <p className="text-sm font-medium text-amber-800">
                  AI prompt parsing was unavailable; used the regex fallback parser instead. Please verify the active filters below.
                </p>
              </div>
            )}
            <FilterBanner criteria={autoResult.criteria} />
            <CandidateList 
              candidates={autoResult.candidates}
              suggestions={autoResult.suggestions}
              shortfallMessage={autoResult.shortfallMessage}
              totalFetched={autoResult.totalFetched || 0}
              totalAfterFilter={autoResult.totalAfterFilter || 0}
              onGenerateMessages={handleGenerateMessages}
              isGenerating={loading}
            />
          </div>
        )}
        
        {step === 3 && (
          <div className="animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-gray-900 mb-4">Review & Send Outreach</h2>
              {messagesFallback && (
                <div className="mb-4 p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-3">
                  <span className="text-amber-500 text-xl mt-0.5">⚠️</span>
                  <p className="text-sm font-medium text-amber-800">
                    AI message generation was unavailable for one or more candidates; fallback template messages were used instead.
                  </p>
                </div>
              )}
              {autoResult?.candidates.map(c => (
                <MessagePreview 
                  key={c.id}
                  candidate={c}
                  message={messages[c.id]}
                  isApproved={approvedIds.has(c.id)}
                  onMessageChange={(msg) => setMessages(prev => ({ ...prev, [c.id]: msg }))}
                  onToggleApprove={(appr) => {
                    const next = new Set(approvedIds);
                    if (appr) next.add(c.id);
                    else next.delete(c.id);
                    setApprovedIds(next);
                  }}
                  onCopyAndOpen={() => handleCopyAndOpen(c.linkedinUrl, messages[c.id])}
                />
              ))}
            </div>
          </div>
        )}
      </main>
      
      <Toast show={toast.show} message={toast.message} />
    </div>
  );
}
