import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';
import { buildOpenApiDocument } from './openapi.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupApp(app);

  // API docs to click through: http://localhost:3000/api/docs
  // (the same description as openapi.json)
  SwaggerModule.setup('api/docs', app, buildOpenApiDocument(app));

  // On Ctrl+C or a restart in watch mode, let Nest call onModuleDestroy
  // (e.g. close database connections) before the process exits.
  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
