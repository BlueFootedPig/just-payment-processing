import { readFile } from 'node:fs/promises';
const candidate = JSON.parse(await readFile(new URL('../release/candidate.json', import.meta.url), 'utf8'));
const expected = process.env.GITHUB_SHA;
if (!/^[0-9a-f]{40}$/.test(expected || '')) throw new Error('A full deployment commit SHA is required.');
const origin = 'https://just-payment-processing.pages.dev';
let matched = false;
for (let attempt = 0; attempt < 12; attempt++) {
    try {
        const response = await fetch(origin + '/deployment.json?revision=' + expected + '&attempt=' + attempt,
            { cache: 'no-store', signal: AbortSignal.timeout(15000) });
        if (response.ok) {
            const deployment = await response.json();
            if (deployment.repository === 'BlueFootedPig/just-payment-processing' && deployment.commit === expected && deployment.branch === 'main') {
                const page = await fetch(origin + '/?revision=' + expected, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
                if (page.ok && (await page.text()).includes('<div id="root">')) {
                    const rcMetadata = await fetch(origin + '/rc/candidate.json?revision=' + expected, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
                    if (rcMetadata.ok) {
                        const deployedCandidate = await rcMetadata.json();
                        const rcPage = await fetch(origin + '/rc/?revision=' + expected, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
                        if (deployedCandidate.version === candidate.version && deployedCandidate.sha256 === candidate.sha256 && rcPage.ok && (await rcPage.text()).includes('/rc/assets/')) { matched = true; break; }
                    }
                }
            }
        }
    } catch { /* Retry propagation or transient lookup failures without redeploying. */ }
    if (attempt < 11) await new Promise(resolve => setTimeout(resolve, 10000));
}
if (!matched) throw new Error('Published payment revision could not be verified. Inspect the deployment before rerunning.');
console.log('Verified published payment commit ' + expected + ' at ' + origin);
