import { Injectable, Logger } from '@nestjs/common';
import { chromium, Browser, Page } from 'playwright';

export interface AutomationCandidate {
  name: string;
  linkedinUrl: string;
  message: string;
}

export interface AutomationResult {
  name: string;
  linkedinUrl: string;
  status: 'sent' | 'failed' | 'skipped';
  error?: string;
}

@Injectable()
export class AutomationService {
  private readonly logger = new Logger(AutomationService.name);

  async runCampaign(
    candidates: AutomationCandidate[],
    onProgress?: (result: AutomationResult) => void,
  ): Promise<AutomationResult[]> {
    const email = process.env.LINKEDIN_EMAIL;
    const password = process.env.LINKEDIN_PASSWORD;

    if (!email || !password) {
      this.logger.error('LINKEDIN_EMAIL or LINKEDIN_PASSWORD not set in .env');
      return candidates.map(c => ({
        name: c.name,
        linkedinUrl: c.linkedinUrl,
        status: 'failed' as const,
        error: 'LinkedIn credentials not configured in .env',
      }));
    }

    const results: AutomationResult[] = [];
    let browser: Browser | null = null;

    try {
      this.logger.log('Launching browser...');
      browser = await chromium.launch({
        headless: process.env.NODE_ENV === 'production' || process.env.RENDER === 'true' || true, // Force headless for server environments
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
        slowMo: 500,     // Slow down actions for visibility
      });

      const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        viewport: { width: 1280, height: 800 },
      });

      const page = await context.newPage();

      // Step 1: Login to LinkedIn
      this.logger.log('Logging into LinkedIn...');
      const loginSuccess = await this.loginToLinkedIn(page, email, password);
      if (!loginSuccess) {
        this.logger.error('LinkedIn login failed');
        await browser.close();
        return candidates.map(c => ({
          name: c.name,
          linkedinUrl: c.linkedinUrl,
          status: 'failed' as const,
          error: 'LinkedIn login failed',
        }));
      }

      this.logger.log('LinkedIn login successful!');

      // Step 2: Visit each candidate's profile and send message
      for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        this.logger.log(`[${i + 1}/${candidates.length}] Processing: ${candidate.name}`);

        try {
          const sent = await this.sendMessageToCandidate(page, candidate);
          const result: AutomationResult = {
            name: candidate.name,
            linkedinUrl: candidate.linkedinUrl,
            status: sent ? 'sent' : 'failed',
            error: sent ? undefined : 'Could not find message button',
          };
          results.push(result);
          onProgress?.(result);
        } catch (err: any) {
          const result: AutomationResult = {
            name: candidate.name,
            linkedinUrl: candidate.linkedinUrl,
            status: 'failed',
            error: err.message || 'Unknown error',
          };
          results.push(result);
          onProgress?.(result);
        }

        // Delay between messages to avoid rate limiting
        if (i < candidates.length - 1) {
          const delay = 3000 + Math.random() * 4000; // 3-7 seconds
          this.logger.log(`Waiting ${Math.round(delay / 1000)}s before next candidate...`);
          await page.waitForTimeout(delay);
        }
      }

      await browser.close();
    } catch (err: any) {
      this.logger.error(`Browser automation error: ${err.message}`);
      if (browser) await browser.close();
    }

    return results;
  }

  private async loginToLinkedIn(page: Page, email: string, password: string): Promise<boolean> {
    try {
      await page.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 30000 });

      // Wait for the page to fully render so we can measure visibility accurately
      await page.waitForTimeout(3000);

      // LinkedIn aggressively injects hidden "honeypot" trap fields to confuse bots.
      // Playwright's locators sometimes fail to filter them properly. 
      // Instead, we evaluate natively in the browser to find the actual visible elements.
      const usernameHandle = await page.evaluateHandle(() => {
        const inputs = Array.from(document.querySelectorAll('input[type="text"], input[type="email"], #username, #session_key'));
        return inputs.find(el => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).visibility !== 'hidden';
        });
      });

      const passwordHandle = await page.evaluateHandle(() => {
        const inputs = Array.from(document.querySelectorAll('input[type="password"], #password, #session_password'));
        return inputs.find(el => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).visibility !== 'hidden';
        });
      });

      const buttonHandle = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('button, input[type="submit"]'));
        return btns.find(el => {
          const rect = el.getBoundingClientRect();
          const style = window.getComputedStyle(el);
          if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden' || style.display === 'none') {
            return false;
          }
          const text = (el as HTMLElement).innerText || (el as HTMLInputElement).value || '';
          return text.trim().toLowerCase() === 'sign in';
        });
      });

      const u = usernameHandle.asElement();
      const p = passwordHandle.asElement();
      const b = buttonHandle.asElement();

      if (!u || !p || !b) {
        this.logger.error('Could not find visible login elements. Saving screenshot to login-failed.png');
        await page.screenshot({ path: 'login-failed.png' });
        return false;
      }

      await u.fill(email);
      await p.fill(password);
      await b.click();

      // Wait for navigation after login
      await page.waitForTimeout(5000);

      // Check if we're logged in (feed page or profile)
      const currentUrl = page.url();
      if (currentUrl.includes('/feed') || currentUrl.includes('/mynetwork') || currentUrl.includes('/in/')) {
        return true;
      }

      // Check for security challenge
      if (currentUrl.includes('/checkpoint') || currentUrl.includes('/challenge')) {
        this.logger.warn('LinkedIn security challenge detected. Please complete it manually in the browser window.');
        // Wait up to 60 seconds for user to complete challenge
        await page.waitForTimeout(60000);
        const postChallengeUrl = page.url();
        return postChallengeUrl.includes('/feed') || postChallengeUrl.includes('/mynetwork');
      }

      return false;
    } catch (err: any) {
      this.logger.error(`Login error: ${err.message}`);
      return false;
    }
  }

  private async sendMessageToCandidate(page: Page, candidate: AutomationCandidate): Promise<boolean> {
    try {
      // Navigate to candidate's LinkedIn profile
      await page.goto(candidate.linkedinUrl, { waitUntil: 'networkidle', timeout: 15000 });
      await page.waitForTimeout(2000);

      // Try to find and click the "Message" button
      const messageButton = await page.$('button:has-text("Message")');
      if (!messageButton) {
        // Try the "Connect" button as an alternative, then message
        this.logger.warn(`No "Message" button found for ${candidate.name}. Trying "Connect"...`);

        const connectButton = await page.$('button:has-text("Connect")');
        if (connectButton) {
          await connectButton.click();
          await page.waitForTimeout(1000);

          // Look for "Add a note" button in the connect dialog
          const addNoteButton = await page.$('button:has-text("Add a note")');
          if (addNoteButton) {
            await addNoteButton.click();
            await page.waitForTimeout(500);

            // Type the message in the note textarea
            const textarea = await page.$('#custom-message');
            if (textarea) {
              // LinkedIn connection note is limited to 300 chars
              const shortMessage = candidate.message.substring(0, 295);
              await textarea.fill(shortMessage);
              await page.waitForTimeout(500);

              // Click "Send"
              const sendButton = await page.$('button:has-text("Send")');
              if (sendButton) {
                await sendButton.click();
                await page.waitForTimeout(1000);
                this.logger.log(`✅ Connection request with note sent to ${candidate.name}`);
                return true;
              }
            }
          }
        }

        this.logger.warn(`Could not message ${candidate.name} (not a connection)`);
        return false;
      }

      // Click the Message button
      await messageButton.click();
      await page.waitForTimeout(1500);

      // Type the message in the message box
      const messageBox = await page.$('div[role="textbox"]');
      if (!messageBox) {
        this.logger.warn(`Message box not found for ${candidate.name}`);
        return false;
      }

      await messageBox.fill(candidate.message);
      await page.waitForTimeout(500);

      // Click Send
      const sendButton = await page.$('button[type="submit"]:has-text("Send")');
      if (sendButton) {
        await sendButton.click();
        await page.waitForTimeout(1000);
        this.logger.log(`✅ Message sent to ${candidate.name}`);
        return true;
      }

      // Alternative: press Enter to send
      await messageBox.press('Enter');
      await page.waitForTimeout(1000);
      this.logger.log(`✅ Message sent to ${candidate.name} (via Enter)`);
      return true;

    } catch (err: any) {
      this.logger.error(`Error messaging ${candidate.name}: ${err.message}`);
      return false;
    }
  }
}
