import { NextRequest, NextResponse } from 'next/server';
import { computePanelGateToken, getAdminPath } from '@/lib/server-mode';

export function proxy(req: NextRequest) {
  const adminPath = getAdminPath(process.env);
  const { pathname } = req.nextUrl;

  if (adminPath && (pathname === adminPath || pathname.startsWith(`${adminPath}/`))) {
    const suffix = pathname.slice(adminPath.length).replace(/^\/+/, '');
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = suffix ? `/api/panel-gate/${suffix}` : '/api/panel-gate';

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set('x-qnq-panel-token', computePanelGateToken(adminPath, process.env));
    requestHeaders.set('x-qnq-admin-base', adminPath);

    return NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders }
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|fonts/|icons/|css/|js/|sw.js|manifest.webmanifest|api/proxy).*)'
  ]
};
