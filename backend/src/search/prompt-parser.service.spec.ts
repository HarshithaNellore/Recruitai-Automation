import { PromptParserService } from './prompt-parser.service';
import { GroqService } from '../shared/groq.service';

describe('PromptParserService (fallback parser)', () => {
  let service: PromptParserService;

  beforeEach(() => {
    const mockGroq = {
      isConfigured: () => false,
    } as unknown as GroqService;
    service = new PromptParserService(mockGroq);
  });

  it('parses "AI Engineers in Hyderabad with 2 years experience" without treating 2 as candidate count', async () => {
    const result = await service.extractRequirements(
      'AI Engineers in Hyderabad with 2 years experience',
    );

    expect(result.usedFallback).toBe(true);
    expect(result.role).toBe('Ai Engineer');
    expect(result.location).toBe('Hyderabad');
    expect(result.minExp).toBe(2);
    expect(result.maxExp).toBe(99);
    expect(result.count).toBeUndefined();
    expect(result.companies).toEqual([]);
  });

  it('parses "Metadata engineers with 3 years experience" without treating 3 as candidate count', async () => {
    const result = await service.extractRequirements(
      'Metadata engineers with 3 years experience',
    );

    expect(result.usedFallback).toBe(true);
    expect(result.role).toBe('Metadata Engineers');
    expect(result.minExp).toBe(3);
    expect(result.maxExp).toBe(99);
    expect(result.count).toBeUndefined();
    expect(result.companies).toEqual([]);
    expect(result.location).toBeUndefined();
  });

  it('parses "Looking for a backend developer at a startup" and ignores "a startup" as a company', async () => {
    const result = await service.extractRequirements(
      'Looking for a backend developer at a startup',
    );

    expect(result.usedFallback).toBe(true);
    expect(result.role).toBe('Backend Developer');
    expect(result.companies).toEqual([]);
    expect(result.count).toBeUndefined();
  });

  it('parses "Find Salesforce developers in Hyderabad" without adding Salesforce as a company', async () => {
    const result = await service.extractRequirements(
      'Find Salesforce developers in Hyderabad',
    );

    expect(result.usedFallback).toBe(true);
    expect(result.role).toBe('Salesforce Developers');
    expect(result.location).toBe('Hyderabad');
    expect(result.companies).toEqual([]);
    expect(result.count).toBeUndefined();
  });

  it('parses "Find me 10 Senior Java Developers from Siemens, Amazon, or Meta"', async () => {
    const result = await service.extractRequirements(
      'Find me 10 Senior Java Developers from Siemens, Amazon, or Meta',
    );

    expect(result.usedFallback).toBe(true);
    expect(result.count).toBe(10);
    expect(result.role).toBe('Java Developer');
    expect(result.minExp).toBe(5);
    expect(result.companies).toEqual(['Siemens', 'Amazon', 'Meta']);
    expect(result.location).toBeUndefined();
  });
});
