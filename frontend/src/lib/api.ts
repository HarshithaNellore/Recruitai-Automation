import { Candidate, SearchResult, ProgressStep, AutonomousResult } from '../types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5000/api';

async function readNdjsonStream(
  url: string,
  body: any,
  onProgress: (step: ProgressStep) => void
): Promise<SearchResult | AutonomousResult | null> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.body) throw new Error('No readable stream available');

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let finalResult: SearchResult | AutonomousResult | null = null;
  // Buffer for incomplete lines split across TCP chunks (Bug 6 fix)
  let lineBuffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    lineBuffer += chunk;
    const lines = lineBuffer.split('\n');

    // The last element may be an incomplete line — keep it in the buffer
    lineBuffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line) as ProgressStep;
        onProgress(parsed);
        if (parsed.result) {
          finalResult = parsed.result;
        }
      } catch (e) {
        console.error('Error parsing NDJSON line', e, line);
      }
    }
  }

  // Process any remaining buffered content
  if (lineBuffer.trim()) {
    try {
      const parsed = JSON.parse(lineBuffer) as ProgressStep;
      onProgress(parsed);
      if (parsed.result) {
        finalResult = parsed.result;
      }
    } catch (e) {
      console.error('Error parsing final NDJSON line', e, lineBuffer);
    }
  }

  return finalResult;
}

export async function searchCandidates(
  prompt: string,
  onProgress: (step: ProgressStep) => void
): Promise<SearchResult | null> {
  const result = await readNdjsonStream(`${API_BASE}/search`, { prompt }, onProgress);
  return result as SearchResult | null;
}

export async function runAutonomous(
  prompt: string,
  onProgress: (step: ProgressStep) => void
): Promise<AutonomousResult | null> {
  const result = await readNdjsonStream(`${API_BASE}/autonomous`, { prompt }, onProgress);
  return result as AutonomousResult | null;
}



export async function generateMessagesViaLLM(
  candidates: Candidate[],
  jobDescription: string,
  recruiterCompany?: string,
): Promise<{ messages: { name: string; message: string }[]; usedFallback: boolean }> {
  const res = await fetch(`${API_BASE}/generate-messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidates: candidates.map(c => ({
        name: c.name,
        role: c.role,
        company: c.company,
        skills: c.skills,
      })),
      jobDescription,
      recruiterCompany: recruiterCompany || '',
    }),
  });
  const data = await res.json();
  return {
    messages: data.messages || [],
    usedFallback: Boolean(data.usedFallback),
  };
}



