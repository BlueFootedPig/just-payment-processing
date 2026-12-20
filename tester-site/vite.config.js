import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
const candidate = JSON.parse(readFileSync(new URL('../release/candidate.json', import.meta.url)));
export default defineConfig({ base: '/rc/', define: { __CANDIDATE__: JSON.stringify(candidate) }, build: { outDir: 'dist', emptyOutDir: true } });
