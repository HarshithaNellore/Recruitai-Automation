import { Controller, Post, Body, Res } from '@nestjs/common';
import { Response } from 'express';
import { AutomationService, AutomationCandidate } from './automation.service';

@Controller('api')
export class AutomationController {
  constructor(private readonly automationService: AutomationService) {}

  @Post('automate')
  async automate(
    @Body('candidates') candidates: AutomationCandidate[],
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'application/x-ndjson');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const send = (data: any) => {
      res.write(JSON.stringify(data) + '\n');
    };

    if (!candidates || candidates.length === 0) {
      send({ status: 'error', message: 'No candidates provided' });
      res.end();
      return;
    }

    send({
      status: 'starting',
      message: `Starting LinkedIn automation for ${candidates.length} candidates...`,
      total: candidates.length,
    });

    const results = await this.automationService.runCampaign(
      candidates,
      (result) => {
        send({
          status: 'progress',
          result,
        });
      },
    );

    const sent = results.filter(r => r.status === 'sent').length;
    const failed = results.filter(r => r.status === 'failed').length;

    send({
      status: 'complete',
      message: `Automation complete. Sent: ${sent}, Failed: ${failed}`,
      results,
      summary: { sent, failed, total: results.length },
    });

    res.end();
  }

  @Post('generate-messages')
  async generateMessages(
    @Body('candidates') candidates: any[],
    @Body('jobDescription') jobDescription: string,
    @Body('recruiterCompany') recruiterCompany: string,
    @Res() res: Response,
  ) {
    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey) {
      res.json({ error: 'GROQ_API_KEY not configured' });
      return;
    }

    const messages: { name: string; message: string }[] = [];

    for (const candidate of candidates) {
      try {
        const prompt = `You are a recruiter writing a personalized LinkedIn outreach message. Keep it concise (under 200 words), professional yet friendly.

Candidate: ${candidate.name}
Current Role: ${candidate.role} at ${candidate.company}
Skills: ${candidate.skills?.join(', ') || 'N/A'}

Job Opening: ${jobDescription || candidate.role}
${recruiterCompany ? `Your Company: ${recruiterCompany}` : ''}

Write a personalized message to reach out to this candidate. Reference their specific experience and skills. Do NOT include a subject line, just the message body.`;

        const apiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [
              { role: 'user', content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 400,
          }),
        });

        if (!apiRes.ok) {
          throw new Error(`Groq API error: ${apiRes.status}`);
        }

        const data = await apiRes.json();
        const messageText = data.choices?.[0]?.message?.content || '';

        messages.push({
          name: candidate.name,
          message: messageText.trim(),
        });
      } catch (err: any) {
        messages.push({
          name: candidate.name,
          message: `Hi ${candidate.name}, I came across your profile and was impressed by your experience as a ${candidate.role}. I'd love to connect and discuss an exciting opportunity that aligns with your background. Would you be open to a quick chat?`,
        });
      }
    }

    res.json({ messages });
  }
}
