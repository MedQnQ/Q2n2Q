import { NextRequest, NextResponse } from 'next/server';
import { handlePreviewAdminApi } from '@/lib/preview-backend';

export const dynamic = 'force-dynamic';

async function handler(
  req: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
): Promise<NextResponse> {
  const BACKEND_URL = (
    process.env.SIDE_BACKEND_URL ||
    process.env.UBUNTU_BACKEND_URL ||
    process.env.BACKEND_URL ||
    ''
  ).replace(/\/+$/, '');
  const isVercelProd = Boolean(process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_ENV);

  if (BACKEND_URL || isVercelProd) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }

  const { slug } = await context.params;
  const subPath = Array.isArray(slug) ? slug.join('/') : String(slug || '');
  return handlePreviewAdminApi(req, subPath);
}

export const GET = handler;
export const POST = handler;
