import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const BACKEND_URL = (
    process.env.SIDE_BACKEND_URL ||
    process.env.UBUNTU_BACKEND_URL ||
    process.env.BACKEND_URL ||
    ''
  ).replace(/\/+$/, '');
  const isVercelProd = Boolean(process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_ENV);

  // Only serve the local preview Admin Control Panel in AI Studio Preview Demo
  if (BACKEND_URL || isVercelProd) {
    return new NextResponse('Not Found', { status: 404 });
  }

  try {
    const htmlPath = path.join(process.cwd(), 'backend', 'side-admin-ui.html');
    let html = fs.readFileSync(htmlPath, 'utf8');

    // Inject a 1-Click Demo Auto-Unlock button and Back to Student Portal link for Preview Demo only
    const demoUnlockBtn = `
        <button type="button" onclick="sessionStorage.setItem('qb_admin_secret','demo_admin');loadDashboard();" class="w-full py-2.5 mt-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold transition shadow-lg">
          ⚡ 1-Click Demo Auto-Unlock (Preview Mode)
        </button>
        <a href="/" class="block text-center text-xs text-slate-400 hover:text-teal-300 mt-3 underline">← Back to Student Portal</a>
      </form>`;
    html = html.replace('</form>', demoUnlockBtn);

    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  } catch (e) {
    return new NextResponse('Admin UI file not found', { status: 500 });
  }
}
