import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';

// The description of the API in the OpenAPI format: every endpoint, what it
// takes and what it returns. Used by the docs page (/api/docs) and to make
// the TypeScript types of the shop and the admin panel (openapi-typescript).
export function buildOpenApiDocument(
  app: Parameters<typeof SwaggerModule.createDocument>[0],
) {
  const config = new DocumentBuilder()
    .setTitle('Shop API')
    .setDescription(
      'Products, cart, checkout, accounts and the admin panel. Prices are in grosze.',
    )
    .setVersion('1.0')
    .build();

  return SwaggerModule.createDocument(app, config, {
    // Names like "ProductsController_findAll" become "findAll", etc.
    operationIdFactory: (controllerKey, methodKey) =>
      `${controllerKey.replace(/Controller$/, '')}_${methodKey}`,
  });
}

// npm run openapi: writes backend/openapi.json.
//
// preview: true builds the app's structure (modules, controllers, routes)
// without creating the services, so no database connection is needed.
async function writeOpenApiFile() {
  const app = await NestFactory.create(AppModule, {
    preview: true,
    logger: false,
  });
  setupApp(app);

  const document = buildOpenApiDocument(app);
  const file = fileURLToPath(new URL('../openapi.json', import.meta.url));
  await writeFile(file, `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
  console.log(`Written ${file}`);
}

// Only when run as a script (node dist/openapi.js), not when imported
if (
  process.argv[1] &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href
) {
  await writeOpenApiFile();
}
