import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_TIMEOUT_MS = 15000;
const DEFAULT_TIMEOUT_MS = 8000;
const MAX_RESPONSE_BYTES = 1024 * 1024; // 1 MB
const MAX_REQUEST_BYTES = '1mb';

const SENSITIVE_HEADER_KEYS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'api-key',
  'x-auth-token',
]);

const BLOCKED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'upgrade',
  'proxy-connection',
  'te',
  'trailer',
]);

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80') ||
      normalized.startsWith('ff')
    ) {
      return true;
    }
    const mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateOrReservedIp(mapped[1]);
    return false;
  }

  return true;
}

async function validateProxyTargetUrl(rawUrl: string): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only http:// and https:// Streamable HTTP endpoints are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Embedded URL credentials are not allowed; use Authorization headers instead.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === 'metadata.google.internal' ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.local')
  ) {
    return { ok: false, reason: 'Loopback and internal hostnames are blocked by the proxy safeguard.' };
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      return { ok: false, reason: 'Private, loopback, and reserved IP ranges are blocked by the proxy safeguard.' };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (records.length === 0) {
      return { ok: false, reason: 'Target hostname could not be resolved.' };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { ok: false, reason: 'Resolved target address belongs to a private or reserved network range.' };
      }
    }
  } catch {
    return { ok: false, reason: 'DNS resolution failed for target endpoint.' };
  }

  return { ok: true, url: parsed };
}

function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    out[lower] = SENSITIVE_HEADER_KEYS.has(lower) ? '[REDACTED]' : value;
  }
  return out;
}

function parseSseOrJson(rawText: string, contentType: string): unknown {
  if (contentType.includes('text/event-stream') || rawText.trimStart().startsWith('event:') || rawText.trimStart().startsWith('data:')) {
    const dataLines = rawText
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    const last = dataLines[dataLines.length - 1];
    if (last) {
      try {
        return JSON.parse(last);
      } catch {
        return { rawEventData: dataLines };
      }
    }
  }
  try {
    return JSON.parse(rawText);
  } catch {
    return { rawText };
  }
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: MAX_REQUEST_BYTES }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'monolith-mcp',
      proxyEnabled: true,
      supportedTransports: ['streamable-http'],
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/mcp/proxy', async (req: Request, res: Response) => {
    const started = performance.now();
    const body = (req.body ?? {}) as {
      url?: unknown;
      payload?: unknown;
      headers?: unknown;
      timeoutMs?: unknown;
      sessionId?: unknown;
    };

    if (typeof body.url !== 'string' || body.url.trim().length === 0) {
      res.status(400).json({
        ok: false,
        source: 'live-proxy',
        error: 'Request must include a non-empty "url" string.',
      });
      return;
    }

    if (!body.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
      res.status(400).json({
        ok: false,
        source: 'live-proxy',
        error: 'Request must include a JSON-RPC "payload" object.',
      });
      return;
    }

    const validation = await validateProxyTargetUrl(body.url.trim());
    if (!validation.ok) {
      res.status(403).json({
        ok: false,
        source: 'live-proxy',
        error: validation.reason,
        durationMs: Math.round(performance.now() - started),
      });
      return;
    }

    const outgoingHeaders: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    };

    if (body.headers && typeof body.headers === 'object' && !Array.isArray(body.headers)) {
      for (const [k, v] of Object.entries(body.headers as Record<string, unknown>)) {
        const key = k.trim().toLowerCase();
        if (!key || BLOCKED_REQUEST_HEADERS.has(key) || typeof v !== 'string') continue;
        // Skip unresolved placeholder tokens like ${TOKEN}
        if (/^\$\{[A-Z0-9_]+\}$/i.test(v.trim())) continue;
        outgoingHeaders[key] = v;
      }
    }

    if (typeof body.sessionId === 'string' && body.sessionId.trim()) {
      outgoingHeaders['mcp-session-id'] = body.sessionId.trim();
    }

    const timeoutMs =
      typeof body.timeoutMs === 'number' && Number.isFinite(body.timeoutMs)
        ? Math.min(MAX_TIMEOUT_MS, Math.max(500, Math.round(body.timeoutMs)))
        : DEFAULT_TIMEOUT_MS;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const upstream = await fetch(validation.url.toString(), {
        method: 'POST',
        headers: outgoingHeaders,
        body: JSON.stringify(body.payload),
        redirect: 'error',
        signal: controller.signal,
      });

      const contentType = upstream.headers.get('content-type') ?? '';
      const rawText = await upstream.text();
      if (Buffer.byteLength(rawText, 'utf8') > MAX_RESPONSE_BYTES) {
        res.status(502).json({
          ok: false,
          source: 'live-proxy',
          statusCode: upstream.status,
          error: 'Upstream MCP response exceeded 1 MB safety limit.',
          durationMs: Math.round(performance.now() - started),
        });
        return;
      }

      const responseHeadersRaw: Record<string, string> = {};
      upstream.headers.forEach((value, key) => {
        responseHeadersRaw[key] = value;
      });

      const parsedBody = parseSseOrJson(rawText, contentType);
      const durationMs = Math.round(performance.now() - started);

      res.status(200).json({
        ok: upstream.ok,
        source: 'live-proxy',
        statusCode: upstream.status,
        durationMs,
        contentType,
        sessionId: upstream.headers.get('mcp-session-id') ?? undefined,
        requestHeadersRedacted: redactHeaders(outgoingHeaders),
        responseHeaders: redactHeaders(responseHeadersRaw),
        body: parsedBody,
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - started);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(isAbort ? 504 : 502).json({
        ok: false,
        source: 'live-proxy',
        statusCode: isAbort ? 504 : 502,
        durationMs,
        requestHeadersRedacted: redactHeaders(outgoingHeaders),
        error: isAbort
          ? `Upstream MCP server timed out after ${timeoutMs}ms.`
          : err instanceof Error
            ? `Proxy request failed: ${err.message}`
            : 'Proxy request failed.',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Monolith MCP server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Monolith MCP server:', err);
  process.exit(1);
});
