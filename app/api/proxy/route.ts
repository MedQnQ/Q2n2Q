import { NextRequest, NextResponse } from 'next/server';
import { handlePreviewProxy } from '@/lib/preview-backend';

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
  const BACKEND_URL = process.env.SIDE_BACKEND_URL || process.env.UBUNTU_BACKEND_URL || process.env.QB_BACKEND_URL;
  const PROXY_SECRET = process.env.VERCEL_PROXY_SECRET;
  const isVercelProd = Boolean(process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_ENV);

  const action = req.nextUrl.searchParams.get('action');
  const authHeader = req.headers.get('authorization') || '';

  if (!BACKEND_URL && !isVercelProd) {
    return handlePreviewProxy(req, action);
  }

  if (!BACKEND_URL || !PROXY_SECRET) {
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
  const clientIp = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  const userAgent = req.headers.get('user-agent') || '';

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-vercel-proxy-secret': PROXY_SECRET,
      'user-agent': userAgent,
    };
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    const options: RequestInit = {
      method: req.method,
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(6000)
    };

    if (req.method === 'POST') {
      let bodyObj: Record<string, any> = {};
      try {
        bodyObj = await req.json();
      } catch (e) {
        bodyObj = {};
      }
      options.body = JSON.stringify({ ...bodyObj, clientIp, userAgent });
    }

    const baseUrl = BACKEND_URL.replace(/\/+$/, '');
    const response = await fetch(`${baseUrl}${targetPath}`, options);
    const text = await response.text();
    let data: any;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (e) {
      data = { error: 'Invalid response from backend server' };
    }
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    return NextResponse.json({ error: 'Cannot reach backend server' }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return handleRequest(req);
}

export async function POST(req: NextRequest) {
  return handleRequest(req);
}
