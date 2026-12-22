import { NextResponse } from 'next/server';
import { parseVault } from '@/lib/vaultParser';
import { getAggregatedStats, initDb, saveVaultDocs, getVaultDocs } from '@/lib/db';

export const dynamic = 'force-dynamic';

let cache = null;
let cacheTime = 0;
const CACHE_TTL = 30000; // 30 seconds
let dbInitialized = false;

export async function GET() {
  try {
    if (!dbInitialized && process.env.POSTGRES_URL) {
      try {
        await initDb();
        dbInitialized = true;
      } catch {
        dbInitialized = false;
      }
    }

    const now = Date.now();
    if (!cache || now - cacheTime > CACHE_TTL) {
      const localVault = parseVault();
      
      if (localVault.isMock && process.env.POSTGRES_URL) {
        // Try fetching from DB if local vault is mock (production)
        let dbDocs = [];
        try {
          dbDocs = await getVaultDocs();
        } catch {
          dbDocs = [];
        }
        if (dbDocs.length > 0) {
          // Construct a vault-like object from DB docs
          cache = {
            ...localVault,
            isMock: false,
            documents: dbDocs,
            metrics: {
              ...localVault.metrics,
              totalDocuments: dbDocs.length,
            }
          };
        } else {
          cache = localVault;
        }
      } else {
        cache = localVault;
      }
      cacheTime = now;
    }

    // Fetch DB stats if possible
    let dbStats = null;
    if (process.env.POSTGRES_URL) {
      try {
        dbStats = await getAggregatedStats();
      } catch {
        dbStats = null;
      }
    }

    // Merge DB stats into vault metrics if available (clone distributions so cached object is never mutated in-place)
    const mergedMetrics = { ...cache.metrics };
    const clonedCategories = (cache.distributions?.categories || []).map(c => ({ ...c }));
    if (dbStats) {
      // "Intel Briefs" label uses totalDocuments
      mergedMetrics.totalDocuments = (mergedMetrics.totalDocuments || 0) + dbStats.total;
      // "Critical Threats" label uses criticalThreats
      mergedMetrics.criticalThreats = (mergedMetrics.criticalThreats || 0) + dbStats.critical;
      
      // Update category distributions with live data
      if (dbStats.categories && dbStats.categories.length > 0) {
        dbStats.categories.forEach(item => {
          const existing = clonedCategories.find(c => c.name === item.category);
          if (existing) {
            existing.value += parseInt(item.count);
          } else {
            clonedCategories.push({ name: item.category, value: parseInt(item.count) });
          }
        });
      }
    }

    const lite = {
      ...cache,
      metrics: mergedMetrics,
      distributions: {
        ...(cache.distributions || {}),
        categories: clonedCategories
      },
      documents: cache.documents.map(({ content, ...rest }) => rest),
    };

    return NextResponse.json(lite, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch (error) {
    console.error('Vault API error:', error);
    // Fallback to basic vault parse if DB fails
    try {
      const basicCache = parseVault();
      return NextResponse.json(basicCache);
    } catch (e) {
      return NextResponse.json({ error: 'System error' }, { status: 500 });
    }
  }
}

export async function POST(request) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.split(' ')[1];
    
    if (!token || token !== process.env.DASHBOARD_API_TOKEN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { documents } = await request.json();
    if (!documents || documents.length === 0) {
      return NextResponse.json({ message: 'No documents to sync' });
    }

    if (!dbInitialized) {
      await initDb();
      dbInitialized = true;
    }

    await saveVaultDocs(documents);
    cache = null; // Clear cache

    return NextResponse.json({ 
      message: 'Vault sync successful', 
      count: documents.length 
    });
  } catch (err) {
    console.error('Vault Sync Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
