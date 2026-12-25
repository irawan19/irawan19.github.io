// Removes the previous build from the repository root. Sources live in app/ and are never touched.
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

for (const path of ['assets', 'index.html']) rmSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), { recursive: true, force: true });
