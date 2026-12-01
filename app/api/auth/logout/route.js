import { NextResponse } from 'next/server';
import { clearCookieAcrossScopes, getCrossOriginAccountHeaders } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';

export async function OPTIONS(request) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(request) });
}

export async function POST(request) {
  const headers = getCrossOriginAccountHeaders(request);
  const response = NextResponse.json({ success: true, message: 'Signed out across Sovereign.' }, { status: 200, headers });
  clearCookieAcrossScopes(response, request, 'sov_session');
  clearCookieAcrossScopes(response, request, 'sov_admin_view_as');
  return response;
}
