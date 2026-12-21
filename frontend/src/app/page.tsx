'use client';

import { useState, useRef } from 'react';
import Header from '@/components/Header';
import SearchBar from '@/components/SearchBar';
import ProgressLoader from '@/components/ProgressLoader';
import FilterBanner from '@/components/FilterBanner';
import CandidateList from '@/components/CandidateList';
import MessagePreview from '@/components/MessagePreview';
import CampaignStatus from '@/components/CampaignStatus';
import Toast from '@/components/Toast';
import { ProgressStep, AutonomousResult, SearchResult, Candidate } from '@/types';
import { runAutonomous, generateMessagesViaLLM, runLinkedInAutomation, AutomationProgress } from '@/lib/api';

export default function Home() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [progressSteps, setProgressSteps] = useState<ProgressStep[]>([]);
  
  const [autoResult, setAutoResult] = useState<AutonomousResult | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  
  const [messages, setMessages] = useState<Record<number, string>>({});
  const [messagesFallback, setMessagesFallback] = useState(false);
  const [approvedIds, setApprovedIds] = useState<Set<number>>(new Set());
  const [campaignQueued, setCampaignQueued] = useState(false);
  const [automationResults, setAutomationResults] = useState<any[]>([]);
  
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
    setCampaignQueued(false);
    setAutomationResults([]);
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

  const handleLaunchCampaign = async () => {
    if (!autoResult || approvedIds.size === 0) return;
    setLoading(true);
    
    const candidatesForAutomation = autoResult.candidates
      .filter(c => approvedIds.has(c.id))
      .map(c => ({
        name: c.name,
        linkedinUrl: c.linkedinUrl,
        message: messages[c.id] || '',
      }));

    try {
      await runLinkedInAutomation(candidatesForAutomation, (update: AutomationProgress) => {
        if (update.result) {
          setAutomationResults(prev => [...prev, update.result]);
        }
        if (update.status === 'complete') {
          setCampaignQueued(true);
        }
      });
    } catch (e) {
      console.error('Automation failed:', e);
      showToast('Automation failed. Check your LinkedIn credentials in .env');
    }
    setLoading(false);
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
            {campaignQueued ? (
              <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
                <div className="text-center mb-6">
                  <div className="text-4xl mb-2">🚀</div>
                  <h2 className="text-xl font-bold text-gray-900">LinkedIn Automation Complete</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {automationResults.filter((r: any) => r.status === 'sent').length} sent, {automationResults.filter((r: any) => r.status === 'failed').length} failed out of {automationResults.length} candidates
                  </p>
                </div>
                {automationResults.map((r: any, i: number) => (
                  <div key={i} className={`flex items-center justify-between p-3 rounded-lg mb-2 ${r.status === 'sent' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                    <span className="font-medium text-gray-900">{r.name}</span>
                    <span className={`text-sm font-semibold ${r.status === 'sent' ? 'text-green-600' : 'text-red-600'}`}>
                      {r.status === 'sent' ? '✅ Sent' : `❌ ${r.error || 'Failed'}`}
                    </span>
                  </div>
                ))}
                <button
                  onClick={() => { resetState(); setLoading(false); }}
                  className="mt-4 w-full bg-gray-900 text-white px-6 py-3 rounded-lg hover:bg-black transition font-semibold"
                >
                  Start New Search
                </button>
              </div>
            ) : (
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
                
                {automationResults.length > 0 && (
                  <div className="mb-4 bg-blue-50 border border-blue-200 p-4 rounded-xl">
                    <h3 className="font-semibold text-blue-900 mb-2">Automation Progress</h3>
                    {automationResults.map((r: any, i: number) => (
                      <div key={i} className="flex items-center justify-between py-1">
                        <span className="text-sm text-gray-700">{r.name}</span>
                        <span className={`text-xs font-semibold ${r.status === 'sent' ? 'text-green-600' : 'text-red-600'}`}>
                          {r.status === 'sent' ? '✅ Sent' : '❌ Failed'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm text-center">
                  <h3 className="font-bold text-gray-900 mb-2">🤖 Automate via LinkedIn</h3>
                  <p className="text-sm text-gray-500 mb-4">
                    Opens a real browser, logs into your LinkedIn, and sends messages to each selected candidate automatically.
                  </p>
                  <button 
                    onClick={handleLaunchCampaign}
                    disabled={loading || approvedIds.size === 0}
                    className="bg-gray-900 text-white px-8 py-3 rounded-lg hover:bg-black transition font-semibold w-full sm:w-auto shadow-sm disabled:opacity-50"
                  >
                    {loading ? 'Sending...' : `Launch LinkedIn Automation (${approvedIds.size} candidates)`}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      
      <Toast show={toast.show} message={toast.message} />
    </div>
  );
}
