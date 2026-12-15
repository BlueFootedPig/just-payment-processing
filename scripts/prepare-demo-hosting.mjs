// The demo owns its own Pages project; no other site's bindings are modified.
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !token) throw new Error('Cloudflare publishing credentials are missing.');
const projectName = 'just-payment-processing';
const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/pages/projects`;
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const existing = await fetch(`${endpoint}/${projectName}`, { headers });
if (existing.ok) {
    const project = await existing.json();
    if (project.result?.production_branch !== 'main') throw new Error('Existing Pages project has a different production branch. Review it before deploying.');
} else if (existing.status === 404) {
    const created = await fetch(endpoint, { method: 'POST', headers,
        body: JSON.stringify({ name: projectName, production_branch: 'main' }) });
    if (!created.ok) throw new Error(`Cannot create demo Pages project (HTTP ${created.status}).`);
} else throw new Error(`Cannot inspect demo Pages project (HTTP ${existing.status}).`);
