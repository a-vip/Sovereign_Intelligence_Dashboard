#!/usr/bin/env node
/**
 * Refreshes data/liveNewsStreams.json via YouTube official Atom feeds + oEmbed owner verification.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.join(__dirname, '..', 'data', 'liveNewsStreams.json');

const LIVE_RX = /\b(live|en direct|en vivo|ao vivo|24\/7|livestream|بث|مباشر|newsroom)\b/i;

async function main() {
  const existing = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
  const streams = existing.streams || {};
  let refreshed = 0;

  for (const [channelId, meta] of Object.entries(streams)) {
    try {
      const feedRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
        signal: AbortSignal.timeout(6000)
      });
      if (!feedRes.ok) continue;
      const xml = await feedRes.text();
      const entries = [...xml.matchAll(/<entry>[\s\S]*?<yt:videoId>([^<]+)<\/yt:videoId>[\s\S]*?<yt:channelId>([^<]+)<\/yt:channelId>[\s\S]*?<title>([^<]+)<\/title>[\s\S]*?<\/entry>/g)];
      const liveCand = entries.find((e) => e[2] === channelId && LIVE_RX.test(e[3]));
      if (liveCand) {
        const vid = liveCand[1];
        const oeRes = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}&format=json`, {
          signal: AbortSignal.timeout(4500)
        });
        if (oeRes.ok) {
          const oe = await oeRes.json();
          if (!meta.authorUrl || !oe.author_url || oe.author_url.toLowerCase() === meta.authorUrl.toLowerCase()) {
            streams[channelId] = {
              ...meta,
              videoId: vid,
              title: oe.title || liveCand[3],
              authorName: oe.author_name || meta.authorName,
              authorUrl: oe.author_url || meta.authorUrl
            };
            refreshed += 1;
          }
        }
      }
    } catch {}
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify({ updatedAt: new Date().toISOString(), streams }, null, 2) + '\n', 'utf8');
  console.log(`[sync-live-news] Verified ${Object.keys(streams).length} channels (${refreshed} refreshed via Atom+oEmbed).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
