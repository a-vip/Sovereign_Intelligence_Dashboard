import { NextResponse } from 'next/server';
import { resolveApiAccess } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/license/introspect  (Authorization: Bearer SOV-XXXX-XXXX-XXXX)
 *
 * Read-only key introspection used by companion services (sovdash-regwatch gateway,
 * sovdash-feeds archive) so one SovDash Team & API key unlocks every product.
 * Does NOT redeem the key, set cookies, or consume quota. Only reveals information
 * about the caller's own key.
 */
export async function GET(request) {
  const access = await resolveApiAccess(request, { metric: 'apiRequests', countRequest: false });
  return NextResponse.json(
    {
      valid: access.authenticated,
      tier: access.tier,
      apiEnabled: access.apiEnabled,
      mcpEnabled: access.mcpEnabled,
      quota: access.apiEnabled ? access.quota : null
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Authorization, X-API-Key'
      }
    }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, X-API-Key'
    }
  });
}
