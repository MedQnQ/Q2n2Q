import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';

export interface UpstreamRequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: Buffer | Uint8Array | ArrayBuffer | string;
  timeoutMs?: number;
}

export interface UpstreamResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  text(): string;
}

/**
 * Low-level Node.js HTTP/HTTPS request client that bypasses Undici's browser
 * WHATWG bad-port blocklist (such as port 6000) so server-to-server proxy
 * requests work reliably on any TCP port (6000, 6500, 8080, etc.).
 */
export function upstreamRequest(
  urlStr: string,
  options: UpstreamRequestOptions = {}
): Promise<UpstreamResponse> {
  return new Promise((resolve, reject) => {
    let parsed: URL;
    try {
      parsed = new URL(urlStr);
    } catch (err) {
      return reject(err);
    }

    const isHttps = parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const port = parsed.port ? Number(parsed.port) : isHttps ? 443 : 80;
    const method = (options.method || 'GET').toUpperCase();
    const timeoutMs = options.timeoutMs ?? 15000;

    const reqHeaders: Record<string, string> = {
      'accept-encoding': 'identity',
      ...(options.headers || {})
    };

    let bodyBuf: Buffer | undefined;
    if (options.body !== undefined && method !== 'GET' && method !== 'HEAD') {
      if (Buffer.isBuffer(options.body)) {
        bodyBuf = options.body;
      } else if (typeof options.body === 'string') {
        bodyBuf = Buffer.from(options.body, 'utf8');
      } else if (options.body instanceof ArrayBuffer) {
        bodyBuf = Buffer.from(options.body);
      } else {
        bodyBuf = Buffer.from(options.body);
      }
      reqHeaders['content-length'] = String(bodyBuf.byteLength);
    } else {
      delete reqHeaders['content-length'];
    }

    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: reqHeaders,
        timeout: timeoutMs
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on('end', () => {
          let raw = Buffer.concat(chunks);
          const enc = String(res.headers['content-encoding'] || '').toLowerCase();
          try {
            if (enc === 'gzip') {
              raw = zlib.gunzipSync(raw);
            } else if (enc === 'deflate') {
              raw = zlib.inflateSync(raw);
            }
          } catch {
            // Keep raw buffer if decompression fails
          }
          resolve({
            status: res.statusCode || 502,
            headers: res.headers,
            body: raw,
            text: () => raw.toString('utf8')
          });
        });
        res.on('error', reject);
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Upstream timeout after ${timeoutMs}ms`));
    });
    req.on('error', reject);

    if (bodyBuf && bodyBuf.byteLength > 0) {
      req.write(bodyBuf);
    }
    req.end();
  });
}
