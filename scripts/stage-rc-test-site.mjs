import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
await mkdir(new URL('../build/rc/', import.meta.url), { recursive: true });
await cp(new URL('../tester-site/dist/', import.meta.url), new URL('../build/rc/', import.meta.url), { recursive: true });
const candidate = await readFile(new URL('../release/candidate.json', import.meta.url), 'utf8');
await writeFile(new URL('../build/rc/candidate.json', import.meta.url), candidate);
console.log('Staged independent RC tester website at /rc/.');
