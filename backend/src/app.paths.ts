import { fileURLToPath } from 'node:url';

// Folders the backend serves files from. Paths are relative to this file, so
// they're right both from src/ (tests) and from dist/ (built app).

// backend/public/images: product illustrations, served at /images
export const IMAGES_DIR = fileURLToPath(
  new URL('../public/images', import.meta.url),
);

// backend/public/images/uploads: images uploaded in the admin panel, served
// at /images/uploads. Not in git: they're data, like the database.
export const UPLOADS_DIR = fileURLToPath(
  new URL('../public/images/uploads', import.meta.url),
);
export const UPLOADS_URL = '/images/uploads';
