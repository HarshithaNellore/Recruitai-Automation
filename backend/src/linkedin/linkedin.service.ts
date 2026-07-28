import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

@Injectable()
export class LinkedinService {
  private readonly logger = new Logger(LinkedinService.name);

  async exchangeCodeForToken(code: string, clientId: string, clientSecret: string, redirectUri: string): Promise<string> {
    const url = 'https://www.linkedin.com/oauth/v2/accessToken';
    const data = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    });

    try {
      const res = await axios.post(url, data.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      return res.data.access_token;
    } catch (err: any) {
      this.logger.error(`Failed to retrieve token: ${err.message}`);
      throw new Error(`Failed to retrieve token: ${err.response?.data?.error_description || err.message}`);
    }
  }
}
