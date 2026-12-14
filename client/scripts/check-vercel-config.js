/**
 * Runs before `npm run build`. On Vercel (which sets VERCEL=1) it stops the
 * build if vercel.json still points /api at the placeholder Render URL,
 * so you get a clear message instead of a live site whose API calls all fail.
 */
import { readFileSync } from 'node:fs';

if (process.env.VERCEL) {
  const config = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
  if (config.includes('YOUR-RENDER-SERVICE')) {
    console.error('\n✖ client/vercel.json still contains YOUR-RENDER-SERVICE.');
    console.error('  Replace it with your Render API host (e.g. stayfinder-api.onrender.com), commit, and redeploy.\n');
    process.exit(1);
  }
}
