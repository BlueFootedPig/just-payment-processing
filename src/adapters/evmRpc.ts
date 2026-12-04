export async function evmRpc<T>(url: string, method: string, params: unknown[] = []): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: controller.signal });
        if (!response.ok) throw new Error(`Polygon RPC returned ${response.status}.`);
        const body = await response.json() as { result?: T; error?: { message?: string } };
        if (body.error || body.result === undefined) throw new Error(body.error?.message || 'Missing RPC response.');
        return body.result;
    } finally { clearTimeout(timer); }
}
