import { Controller, Get, Query, Res, BadRequestException } from '@nestjs/common';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { LinkedinService } from './linkedin.service';

@Controller('api')
export class LinkedinController {
  constructor(
    private readonly config: ConfigService,
    private readonly linkedinService: LinkedinService
  ) {}

  @Get('status')
  status() {
    const token = process.env.LINKEDIN_ACCESS_TOKEN || this.config.get('LINKEDIN_ACCESS_TOKEN');
    return { linkedin_connected: !!(token && token.trim()) };
  }

  @Get('linkedin/auth')
  auth(@Res() res: Response) {
    const clientId = this.config.get('LINKEDIN_CLIENT_ID');
    const redirectUri = this.config.get('LINKEDIN_REDIRECT_URI');
    
    const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${redirectUri}&scope=openid%20profile%20email`;
    
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.redirect(authUrl);
  }

  @Get('linkedin/callback')
  async callback(@Query('code') code: string, @Query('error') error: string, @Query('error_description') errorDescription: string, @Res() res: Response) {
    if (error) {
      return res.status(400).send(`<h3>LinkedIn Error: ${error}</h3><p>${errorDescription}</p>`);
    }
    if (!code) {
      return res.status(400).send('Authorization failed. No code returned.');
    }

    const clientId = this.config.get('LINKEDIN_CLIENT_ID');
    const clientSecret = this.config.get('LINKEDIN_CLIENT_SECRET');
    const redirectUri = this.config.get('LINKEDIN_REDIRECT_URI');

    try {
      const accessToken = await this.linkedinService.exchangeCodeForToken(code, clientId!, clientSecret!, redirectUri!);
      
      // Store in memory (just like Python version)
      process.env.LINKEDIN_ACCESS_TOKEN = accessToken;
      
      const frontendUrl = this.config.get('FRONTEND_URL', 'http://localhost:3000');
      
      return res.send(`
        <h3>Authentication Successful!</h3>
        <p>Access Token retrieved and securely stored in memory.</p>
        <script>setTimeout(function(){ window.location.href = "${frontendUrl}"; }, 3000);</script>
      `);
    } catch (err: any) {
      return res.status(400).send(`Failed to retrieve token: ${err.message}`);
    }
  }
}
