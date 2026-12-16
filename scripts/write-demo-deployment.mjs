import { writeFile } from 'node:fs/promises';

const commit = process.env.GITHUB_SHA;
if (!/^[0-9a-f]{40}$/.test(commit || '')) throw new Error('A full deployment commit SHA is required.');
if (process.env.GITHUB_REPOSITORY !== 'BlueFootedPig/just-payment-processing') {
    throw new Error('Deployment metadata must describe the payment repository.');
}
await writeFile(new URL('../build/deployment.json', import.meta.url), JSON.stringify({
    repository: process.env.GITHUB_REPOSITORY,
    commit,
    branch: 'main'
}) + '\n');
