'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Film } from 'lucide-react';

/**
 * Unified video/GIF/HLS media player for signal detail panels.
 * Supports HLS (.m3u8 via hls.js on non-Safari or native playback on Safari/iOS),
 * MP4/WebM HTML5 video, and animated GIF/WebP image URLs with a clean source fallback.
 */
export default function MediaVideoPlayer({ url, type = 'video', poster, caption, fallbackUrl }) {
  const videoRef = useRef(null);
  const [loadError, setLoadError] = useState(false);

  const cleanUrl = String(url || '').trim();
  const isImageAnim =
    /\.(gif|webp|png|jpe?g)(\?|$)/i.test(cleanUrl) && !/\.(m3u8|mp4|webm|mov)(\?|$)/i.test(cleanUrl);
  const isHls = /\.m3u8(\?|$)/i.test(cleanUrl);
  const isGifLoop = String(type || '').toLowerCase() === 'gif';

  useEffect(() => {
    setLoadError(false);
    if (!cleanUrl || isImageAnim) return;

    const video = videoRef.current;
    if (!video) return;

    if (!isHls) {
      video.src = cleanUrl;
      return;
    }

    // Native HLS support (Safari / iOS WebKit)
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = cleanUrl;
      return;
    }

    let hls = null;
    let cancelled = false;
    let recoveredMedia = false;

    import('hls.js')
      .then((mod) => {
        if (cancelled) return;
        const Hls = mod?.default || mod;
        if (!Hls || !Hls.isSupported()) {
          setLoadError(true);
          return;
        }
        hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          backBufferLength: 30
        });
        hls.loadSource(cleanUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (_ev, data) => {
          if (!data?.fatal) return;
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recoveredMedia) {
            recoveredMedia = true;
            hls.recoverMediaError();
            return;
          }
          setLoadError(true);
          try {
            hls.destroy();
          } catch {}
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
      if (hls) {
        try {
          hls.destroy();
        } catch {}
      }
    };
  }, [cleanUrl, isImageAnim, isHls]);

  if (!cleanUrl) return null;

  if (isImageAnim) {
    return (
      <a
        href={cleanUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{ display: 'block', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--sov-border)' }}
      >
        <img
          src={cleanUrl}
          alt={caption || 'Animated media'}
          loading="lazy"
          style={{ width: '100%', maxHeight: '240px', objectFit: 'cover', display: 'block' }}
        />
      </a>
    );
  }

  if (loadError) {
    const extHref = fallbackUrl || cleanUrl;
    return (
      <div
        style={{
          borderRadius: '6px',
          overflow: 'hidden',
          border: '1px solid var(--sov-border)',
          background: '#020617',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {poster && (
          <img
            src={poster}
            alt={caption || 'Video preview'}
            style={{ width: '100%', maxHeight: '190px', objectFit: 'cover', display: 'block', opacity: 0.78 }}
          />
        )}
        <div
          style={{
            padding: '10px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            fontSize: '11.5px',
            color: '#e2e8f0'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#94a3b8' }}>
            <Film size={13} color="#38bdf8" />
            <span>Stream blocked in embedded frame</span>
          </span>
          <a
            href={extHref}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 9px',
              borderRadius: '5px',
              background: 'rgba(56, 189, 248, 0.16)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              color: '#38bdf8',
              fontWeight: 700,
              fontSize: '11px',
              textDecoration: 'none',
              whiteSpace: 'nowrap'
            }}
          >
            <span>Open Video on Source</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      controls
      playsInline
      autoPlay={isGifLoop}
      loop={isGifLoop}
      muted={isGifLoop}
      preload="metadata"
      poster={poster || undefined}
      onError={() => {
        if (!isHls) setLoadError(true);
      }}
      style={{
        width: '100%',
        maxHeight: '240px',
        borderRadius: '6px',
        background: '#020617',
        display: 'block'
      }}
    />
  );
}
