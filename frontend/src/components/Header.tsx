'use client';

import { useEffect, useState } from 'react';
import { fetchStatus, getLinkedinAuthUrl } from '../lib/api';

export default function Header() {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let mounted = true;
    const checkStatus = async () => {
      const status = await fetchStatus();
      if (mounted) {
        setConnected(status);
      }
    };
    checkStatus();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
      <div className="max-w-5xl mx-auto px-6 py-4 flex justify-between items-center">
        <div className="flex flex-col">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
              </svg>
            </div>
            <h1 className="text-xl font-extrabold text-gray-900 tracking-tight">RecruitAI</h1>
          </div>
          <p className="text-[11px] text-gray-400 mt-0.5 ml-[46px] font-medium tracking-wide uppercase">Intelligent Autonomous Sourcing</p>
        </div>
        
        <a 
          href={connected ? '#' : getLinkedinAuthUrl()} 
          onClick={e => connected && e.preventDefault()}
          className={`px-4 py-2 rounded-lg font-medium transition shadow-sm flex items-center space-x-2 text-sm ${
            connected 
              ? 'bg-green-50 border border-green-200 text-green-700 hover:bg-green-50' 
              : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
        >
          {connected ? (
            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
            </svg>
          ) : (
            <svg className="w-5 h-5 text-[#0a66c2]" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
            </svg>
          )}
          <span>{connected ? 'Connected to LinkedIn' : 'Connect LinkedIn'}</span>
        </a>
      </div>
    </header>
  );
}
