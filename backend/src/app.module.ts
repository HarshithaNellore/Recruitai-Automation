import { Module } from '@nestjs/common';
import { Controller, Get } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'path';
import { SearchModule } from './search/search.module';
import { LinkedinModule } from './linkedin/linkedin.module';
import { AutomationModule } from './automation/automation.module';
import { SharedModule } from './shared/shared.module';

@Controller()
export class AppController {
  @Get()
  root() {
    return {
      app: 'RecruitAI Backend',
      status: 'running',
      api: '/api',
      routes: [
        'POST /api/search',
        'POST /api/autonomous',
        'POST /api/generate-messages',
        'POST /api/automate',
        'GET  /api/status',
        'GET  /api/linkedin/auth',
        'GET  /api/linkedin/callback',
      ],
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(__dirname, '../../.env'),
    }),
    SharedModule,
    SearchModule,
    LinkedinModule,
    AutomationModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
