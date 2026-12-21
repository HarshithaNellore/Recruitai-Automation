import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS for Next.js frontend (allow both localhost and 127.0.0.1)
  app.enableCors({
    origin: process.env.FRONTEND_URL
      ? process.env.FRONTEND_URL.split(',').map(s => s.trim())
      : ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  });

  const port = process.env.PORT || 5000;
  await app.listen(port);

  console.log('===============================================================');
  console.log(' RecruitAI Backend (NestJS) is running');
  console.log(` API:       http://localhost:${port}`);
  console.log(` Frontend:  ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
  console.log('===============================================================');
}

bootstrap();
