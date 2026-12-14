#!/usr/bin/env node
/**
 * Optional standalone maintenance script to scrub legacy `<p>`, `</p>`, `<br>`,
 * and encoded HTML entities from stored Neon PostgreSQL rows (`sigint_events`, `rss_items`).
 * Safe to run once Neon database quota is active.
 */

import { sql } from '@vercel/postgres';
import { stripHtmlToCleanText } from '../lib/textClean.js';

async function main() {
  if (!process.env.POSTGRES_URL) {
    console.error('POSTGRES_URL is not set. Nothing to migrate.');
    process.exit(1);
  }

  const { rows: events } = await sql`
    SELECT id, title, details
    FROM sigint_events
    WHERE title ~ '<[^>]+>|&lt;|&gt;|&amp;|<!\\[CDATA\\['
       OR details::text ~ '<[^>]+>|&lt;|&gt;|&amp;|<!\\[CDATA\\['
    LIMIT 2000
  `;

  let updatedEvents = 0;
  for (const row of events) {
    const cleanTitle = stripHtmlToCleanText(row.title || '');
    let detailsObj = row.details;
    if (typeof detailsObj === 'string') {
      try { detailsObj = JSON.parse(detailsObj); } catch { detailsObj = {}; }
    }
    if (!detailsObj || typeof detailsObj !== 'object') detailsObj = {};
    const cleanSummary = detailsObj.summary ? stripHtmlToCleanText(detailsObj.summary) : '';

    if (cleanTitle !== row.title || (cleanSummary && cleanSummary !== detailsObj.summary)) {
      const nextDetails = { ...detailsObj, summary: cleanSummary || detailsObj.summary };
      await sql`
        UPDATE sigint_events
        SET title = ${cleanTitle || row.title},
            details = ${JSON.stringify(nextDetails)}::jsonb
        WHERE id = ${row.id}
      `;
      updatedEvents++;
    }
  }

  const { rows: rssRows } = await sql`
    SELECT id, title, summary
    FROM rss_items
    WHERE title ~ '<[^>]+>|&lt;|&gt;|&amp;|<!\\[CDATA\\['
       OR summary ~ '<[^>]+>|&lt;|&gt;|&amp;|<!\\[CDATA\\['
    LIMIT 2000
  `;

  let updatedRss = 0;
  for (const row of rssRows) {
    const cleanTitle = stripHtmlToCleanText(row.title || '');
    const cleanSummary = stripHtmlToCleanText(row.summary || '', 380);
    if (cleanTitle !== row.title || cleanSummary !== row.summary) {
      await sql`
        UPDATE rss_items
        SET title = ${cleanTitle || row.title},
            summary = ${cleanSummary}
        WHERE id = ${row.id}
      `;
      updatedRss++;
    }
  }

  console.log(`Sanitization complete: updated ${updatedEvents} sigint_events rows and ${updatedRss} rss_items rows.`);
}

main().catch((err) => {
  console.error('clean-db-html failed:', err.message);
  process.exit(1);
});
