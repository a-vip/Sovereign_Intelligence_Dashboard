import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getUserById, initDb } from '@/lib/db';
import {
  addPrivateDoc,
  deletePrivateDoc,
  extractUploadedDocumentText,
  listPrivateDocs,
  recordAuditEvent,
  resolveEffectiveAccountContext
} from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB per PDF/MD/TXT doc

async function requireTeamAccount(request) {
  await initDb();
  const session = extractSessionPayload(request);
  if (!session?.email) {
    return { error: NextResponse.json({ success: false, error: 'Sign in required.' }, { status: 401 }) };
  }
  const dbUser = session.uid ? await getUserById(session.uid).catch(() => null) : null;
  const user = dbUser || {
    id: session.uid || session.email,
    email: session.email,
    role: session.role || 'analyst',
    tier: session.tier || 'free'
  };
  const account = await resolveEffectiveAccountContext(user, {
    impersonatedTier: extractImpersonatedTier(request, session)
  });
  return { user, account };
}

export async function GET(request) {
  try {
    const auth = await requireTeamAccount(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    const maxDocs = account.entitlements.maxPrivateDocs || 0;
    if (maxDocs === 0 || !account.workspace) {
      return NextResponse.json({
        success: true,
        unlocked: false,
        tier: account.tier,
        maxDocs: 0,
        docs: [],
        upgradeUrl: 'https://sovdash.com/pricing.html#team'
      });
    }

    const docs = await listPrivateDocs(account.workspace.id);
    return NextResponse.json({
      success: true,
      unlocked: true,
      tier: account.tier,
      maxDocs,
      usedDocs: docs.length,
      docs
    });
  } catch (error) {
    console.error('[/api/team/private-docs GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireTeamAccount(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    const maxDocs = account.entitlements.maxPrivateDocs || 0;
    if (maxDocs === 0 || !account.workspace) {
      return NextResponse.json(
        {
          success: false,
          code: 'TEAM_FEATURE_REQUIRED',
          error:
            'Team Document RAG (upload up to 25 internal PDFs, Markdown, or policy drafts to cross-reference against SovDash legal profiles) requires Team & API ($129/mo) or Enterprise Custom.',
          upgradeUrl: 'https://sovdash.com/pricing.html#team'
        },
        { status: 403 }
      );
    }

    const contentType = request.headers.get('content-type') || '';
    let filename = 'policy-draft.txt';
    let mimeType = 'text/plain';
    let contentText = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json({ success: false, error: 'Missing file field in multipart upload.' }, { status: 400 });
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ success: false, error: 'File exceeds 4 MB per-document limit.' }, { status: 413 });
      }
      filename = file.name || 'uploaded-policy.pdf';
      mimeType = file.type || (filename.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'text/plain');
      const buf = Buffer.from(await file.arrayBuffer());
      contentText = extractUploadedDocumentText(buf, filename, mimeType);
    } else {
      const body = await request.json().catch(() => ({}));
      filename = String(body.filename || 'policy-draft.md').trim();
      mimeType = String(body.mimeType || 'text/markdown');
      contentText = extractUploadedDocumentText(String(body.content || ''), filename, mimeType);
    }

    const doc = await addPrivateDoc({
      workspaceId: account.workspace.id,
      ownerEmail: account.email,
      filename,
      mimeType,
      contentText,
      maxDocs
    });

    await recordAuditEvent({
      workspaceId: account.workspace.id,
      userEmail: account.email,
      eventType: 'private_doc_uploaded',
      summary: `Indexed private RAG doc "${doc.filename}" (${doc.wordCount} words, ${doc.chunkCount} chunks)`,
      metadata: { docId: doc.id, sha256: doc.sha256, wordCount: doc.wordCount }
    });

    return NextResponse.json({ success: true, doc }, { status: 201 });
  } catch (error) {
    console.error('[/api/team/private-docs POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireTeamAccount(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    if (!account.workspace || account.entitlements.maxPrivateDocs === 0) {
      return NextResponse.json({ success: false, error: 'Team & API plan required.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json({ success: false, error: 'Document id required.' }, { status: 400 });
    }

    const res = await deletePrivateDoc(account.workspace.id, id);
    if (res.deleted) {
      await recordAuditEvent({
        workspaceId: account.workspace.id,
        userEmail: account.email,
        eventType: 'private_doc_deleted',
        summary: `Removed private RAG doc ${id}`
      });
    }
    return NextResponse.json({ success: true, ...res });
  } catch (error) {
    console.error('[/api/team/private-docs DELETE] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
