import { NextRequest, NextResponse } from 'next/server';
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
  const BACKEND_URL = (
    process.env.UBUNTU_BACKEND_URL ||
    process.env.SIDE_BACKEND_URL ||
    process.env.QB_BACKEND_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const PROXY_SECRET = (process.env.VERCEL_PROXY_SECRET || '').trim();

  if (!BACKEND_URL || !PROXY_SECRET) {
    return NextResponse.json(
      {
        error:
          'Backup frontend is not connected yet (set UBUNTU_BACKEND_URL and VERCEL_PROXY_SECRET in Vercel Environment Variables).'
      },
      { status: 503 }
    );
  }

  const action = req.nextUrl.searchParams.get('action');
  if (!action || !ROUTES[action]) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  const targetPath = ROUTES[action];
  const authHeader = req.headers.get('authorization') || '';
  const forwarded = req.headers.get('x-forwarded-for');
  const clientIp = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  const userAgent = req.headers.get('user-agent') || '';

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-vercel-proxy-secret': PROXY_SECRET,
      'user-agent': userAgent
    };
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
      data = { error: 'Invalid response from main server' };
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: 'Cannot reach main backend server' }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return handleRequest(req);
}

export async function POST(req: NextRequest) {
  return handleRequest(req);
}
