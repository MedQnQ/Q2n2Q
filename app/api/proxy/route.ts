import { NextRequest, NextResponse } from 'next/server';
import { handlePreviewProxy } from '@/lib/preview-backend';
import {
  getBackendBaseUrl,
  isDemoPreviewMode,
  isSingleServerMode
} from '@/lib/server-mode';
import { upstreamRequest } from '@/lib/upstream-fetch';

const ROUTES: Record<string, string> = {
  courses: '/courses',
  login: '/auth/login',
  register: '/auth/register',
  profile: '/profile',
  update_profile: '/profile/update',
  reset_device: '/profile/reset-device',
  redeem_license: '/profile/redeem-license',
  sync_progress: '/progress/sync',
  qdata: '/qdata',
  ping: '/ping'
};

async function handleRequest(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action');
  const authHeader = req.headers.get('authorization') || '';

  if (isDemoPreviewMode(process.env)) {
    return handlePreviewProxy(req, action);
  }

  const BACKEND_URL = getBackendBaseUrl(process.env);
  const PROXY_SECRET = (process.env.VERCEL_PROXY_SECRET || '').trim();
  const singleServer = isSingleServerMode(process.env);

  if (!BACKEND_URL || (!PROXY_SECRET && !singleServer)) {
    return NextResponse.json(
      { error: 'Backend server is not configured (missing SIDE_BACKEND_URL / UBUNTU_BACKEND_URL or VERCEL_PROXY_SECRET)' },
      { status: 503 }
    );
  }

  if (!action || !ROUTES[action]) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  const targetPath = ROUTES[action];
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  const clientIp = forwarded ? forwarded.split(',')[0].trim() : (realIp || 'unknown');
  const userAgent = req.headers.get('user-agent') || '';

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'user-agent': userAgent,
    };
    if (PROXY_SECRET) {
      headers['x-vercel-proxy-secret'] = PROXY_SECRET;
    }
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    let bodyStr: string | undefined;
    if (req.method === 'POST') {
      let bodyObj: Record<string, any> = {};
      try {
        bodyObj = await req.json();
      } catch {
        bodyObj = {};
      }
      bodyStr = JSON.stringify({ ...bodyObj, clientIp, userAgent });
    }

    const response = await upstreamRequest(`${BACKEND_URL}${targetPath}`, {
      method: req.method,
      headers,
      body: bodyStr,
      timeoutMs: 8000
    });
    const text = response.text();
    let data: any;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: 'Invalid response from backend server' };
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: 'Cannot reach backend server' }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return handleRequest(req);
}

export async function POST(req: NextRequest) {
  return handleRequest(req);
}
