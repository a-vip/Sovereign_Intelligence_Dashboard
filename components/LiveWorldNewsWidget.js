'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Tv, Play, Pause, Volume2, VolumeX, Subtitles, Maximize2, Minimize2,
  X, RefreshCw, Search, Grid, Headphones, Minus, GripHorizontal, Settings
} from 'lucide-react';
import CountryFlag from './CountryFlag';

export const LIVE_NEWS_CHANNELS = [
  // Global & Multilingual Wires
  { id: 'UCNye-wNBqNL5ZzHSJj3l8Bg', name: 'Al Jazeera English', country: 'Qatar / Global', flag: '🇶🇦', region: 'Global', color: '#f59e0b' },
  { id: 'UCfiwzLy-8yKzIbsmZTzxDgw', name: 'Al Jazeera Arabic', country: 'Qatar / MENA', flag: '🇶🇦', region: 'Middle East', color: '#d97706' },
  { id: 'UCIALMKvObZNtJ6AmdCLP7Lg', name: 'Bloomberg Television', country: 'United States / Global', flag: '🇺🇸', region: 'Global', color: '#38bdf8' },
  { id: 'UC5O114-PQNYkurlTg6hekZw', name: 'UN Web TV', country: 'United Nations HQ', flag: '🇺🇳', region: 'Global', color: '#0ea5e9' },
  // Europe & UK
  { id: 'UC16niRr50-MSBwiO3YDb3RA', name: 'BBC World / BBC News', country: 'United Kingdom', flag: '🇬🇧', region: 'Europe & UK', color: '#b91c1c' },
  { id: 'UCoMdktPbSTixAyNGwb-UYkQ', name: 'Sky News', country: 'United Kingdom', flag: '🇬🇧', region: 'Europe & UK', color: '#ef4444' },
  { id: 'UC0vn8ISa4LKMunLbzaXLnOQ', name: 'GB News', country: 'United Kingdom', flag: '🇬🇧', region: 'Europe & UK', color: '#2563eb', officialLiveUrl: 'https://www.gbnews.com/watch-live' },
  { id: 'UCQfwfsi5VrQ8yKZ-UWmAEFg', name: 'France 24 English', country: 'France', flag: '🇫🇷', region: 'Europe & UK', color: '#3b82f6' },
  { id: 'UCCCPCZNChQdGa9EkATeye4g', name: 'France 24 Français', country: 'France', flag: '🇫🇷', region: 'Europe & UK', color: '#1d4ed8' },
  { id: 'UCUdOoVWuWmgo1wByzcsyKDQ', name: 'France 24 Español', country: 'France / LatAm', flag: '🇫🇷', region: 'Europe & UK', color: '#0284c7' },
  { id: 'UCknLrEdhRCp1aegoMqRaCZg', name: 'DW News', country: 'Germany', flag: '🇩🇪', region: 'Europe & UK', color: '#22d3ee' },
  { id: 'UCT4Jg8h03dD0iN3Pb5L0PMA', name: 'DW Español', country: 'Germany / LatAm', flag: '🇩🇪', region: 'Europe & UK', color: '#06b6d4' },
  { id: 'UCSrZ3UV4jOidv8ppoVuvW9Q', name: 'Euronews', country: 'Pan-European', flag: '🇪🇺', region: 'Europe & UK', color: '#60a5fa' },
  { id: 'UCwd8Byi93KbnsYmCcKLExvQ', name: 'Negocios TV', country: 'Spain · Spanish', flag: '🇪🇸', region: 'Europe & UK', color: '#f59e0b' },
  { id: 'UCBjUPsHj7bXt24SUWNoZ0zA', name: 'TVP World', country: 'Poland · English', flag: '🇵🇱', region: 'Europe & UK', color: '#dc2626' },
  { id: 'UCX-xHRN9CnoXto5gcPskANA', name: 'UNITED24 Ukraine', country: 'Ukraine · English', flag: '🇺🇦', region: 'Europe & UK', color: '#3b82f6' },
  // Americas (US & Latin America)
  { id: 'UCupvZG-5ko_eiXAupbDfxWw', name: 'CNN', country: 'United States · English', flag: '🇺🇸', region: 'Americas', color: '#cc0000' },
  { id: 'UCXIJgqnII2ZOINSWNOGFThA', name: 'Fox News (No Audio)', country: 'United States · English', flag: '🇺🇸', region: 'Americas', color: '#003366' },
  { id: 'UCx6h-dWzJ5NpAlja1YsApdg', name: 'Newsmax', country: 'United States · English', flag: '🇺🇸', region: 'Americas', color: '#1d4ed8' },
  { id: 'UCJg9wBPyKMNA5sRDnvzmkdg', name: 'LiveNOW from FOX', country: 'United States', flag: '🇺🇸', region: 'Americas', color: '#2563eb' },
  { id: 'UCBi2mrWuNuyYy4gbM6fU18Q', name: 'ABC News Live', country: 'United States', flag: '🇺🇸', region: 'Americas', color: '#38bdf8' },
  { id: 'UCeY0bbntWzzVIaj2z3QigXg', name: 'NBC News NOW', country: 'United States', flag: '🇺🇸', region: 'Americas', color: '#a855f7' },
  { id: 'UC8p1vwvWtl6T73JiExfWs1g', name: 'CBS News 24/7', country: 'United States', flag: '🇺🇸', region: 'Americas', color: '#6366f1' },
  { id: 'UCTln5ss6h6L_xNfMeujfPbg', name: 'Scripps News', country: 'United States', flag: '🇺🇸', region: 'Americas', color: '#14b8a6' },
  { id: 'UCj6PcyLvpnIRT_2W_mwa9Aw', name: 'TN Todo Noticias', country: 'Argentina', flag: '🇦🇷', region: 'Americas', color: '#38bdf8' },
  { id: 'UCFxHplbcoJK9m70c4VyTIxg', name: 'MILENIO', country: 'Mexico', flag: '🇲🇽', region: 'Americas', color: '#10b981' },
  { id: 'UCvdwhh_fDyWccR42-rReZLw', name: 'CNN Brasil', country: 'Brazil', flag: '🇧🇷', region: 'Americas', color: '#e11d48' },
  // Middle East
  { id: 'UCat6bC0Wrqq9Bcq7EkH_yQw', name: 'Iran International', country: 'Iran · Persian', flag: '🇮🇷', region: 'Middle East', color: '#dc2626' },
  { id: 'UCIJXOvggjKtCagMfxvcCzAA', name: 'Sky News Arabia', country: 'UAE · Arabic', flag: '🇦🇪', region: 'Middle East', color: '#0ea5e9' },
  { id: 'UC7fWeaHhqgM4Ry-RMpM2YYw', name: 'TRT World', country: 'Türkiye', flag: '🇹🇷', region: 'Middle East', color: '#14b8a6' },
  { id: 'UCahpxixMCwoANAftn6IxkTg', name: 'Al Arabiya', country: 'Saudi Arabia / UAE', flag: '🇸🇦', region: 'Middle East', color: '#10b981' },
  // Asia-Pacific & Global South
  { id: 'UCzznO4xSV8BKnUBPyswtCUw', name: 'Arirang TV', country: 'South Korea · English', flag: '🇰🇷', region: 'Asia-Pacific', color: '#0284c7' },
  { id: 'UC5BMQOsAB8hKUyHu9KI6yig', name: 'KBS World', country: 'South Korea · Korean', flag: '🇰🇷', region: 'Asia-Pacific', color: '#3b82f6' },
  { id: 'UC83jt4dlz1Gjl58fzQrrKZg', name: 'CNA (Channel NewsAsia)', country: 'Singapore', flag: '🇸🇬', region: 'Asia-Pacific', color: '#ef4444' },
  { id: 'UCSPEjw8F2nQDtmUKPFNF7_A', name: 'NHK World-Japan', country: 'Japan', flag: '🇯🇵', region: 'Asia-Pacific', color: '#38bdf8' },
  { id: 'UC_gUM8rL-Lrg6O3adPW9K1g', name: 'WION', country: 'India', flag: '🇮🇳', region: 'Asia-Pacific', color: '#f97316' },
  { id: 'UCZFMm1mMw0F81Z37aaEzTUA', name: 'NDTV 24x7', country: 'India', flag: '🇮🇳', region: 'Asia-Pacific', color: '#e11d48' },
  { id: 'UCYPvAwZP8pZhSMW8qs7cVCw', name: 'India Today', country: 'India', flag: '🇮🇳', region: 'Asia-Pacific', color: '#ea580c' },
  { id: 'UCwqusr8YDwM-3mEYTDeJHzw', name: 'Republic World', country: 'India', flag: '🇮🇳', region: 'Asia-Pacific', color: '#dc2626' },
  { id: 'UC6RJ7-PaXg6TIH2BzZfTV7w', name: 'Times Now', country: 'India', flag: '🇮🇳', region: 'Asia-Pacific', color: '#b91c1c' },
  { id: 'UC_vt34wimdCzdkrzVejwX9g', name: 'Geo News', country: 'Pakistan', flag: '🇵🇰', region: 'Asia-Pacific', color: '#16a34a' },
  { id: 'UCVgO39Bk5sMo66-6o6Spn6Q', name: 'ABC News Australia', country: 'Australia', flag: '🇦🇺', region: 'Asia-Pacific', color: '#0284c7' },
  { id: 'UCgrNz-aDmcr2uuto8_DL2jg', name: 'CGTN', country: 'China / Global', flag: '🇨🇳', region: 'Asia-Pacific', color: '#ef4444' },
  // Africa & Global South
  { id: 'UC1_E8NeF5QHY2dtdLRBCCLA', name: 'Africanews', country: 'Republic of Congo / Pan-Africa', flag: '🌍', region: 'Africa', color: '#10b981' },
  { id: 'UCEXGDNclvmg6RW0vipJYsTQ', name: 'Channels Television', country: 'Nigeria', flag: '🇳🇬', region: 'Africa', color: '#22c55e' },
  { id: 'UCyEJX-kSj0kOOCS7Qlq2G7g', name: 'ARISE News', country: 'Nigeria', flag: '🇳🇬', region: 'Africa', color: '#f59e0b' },
  { id: 'UCgp4A6I8LCWrhUzn-5SbKvA', name: 'TVC News', country: 'Nigeria', flag: '🇳🇬', region: 'Africa', color: '#3b82f6' },
  { id: 'UC8yH-uI81UUtEMDsowQyx1g', name: 'SABC News', country: 'South Africa', flag: '🇿🇦', region: 'Africa', color: '#14b8a6' },
  { id: 'UCKVsdeoHExltrWMuK0hOWmg', name: 'KTN News', country: 'Kenya', flag: '🇰🇪', region: 'Africa', color: '#dc2626' },
  // Verified Live Maritime, Ports & Chokepoints
  { id: 'cam-norfolk-ships', channelId: 'UCBtyFLeMnYT5aGWUsDYxkyw', name: 'Norfolk Ships (Thimble Shoals)', country: 'United States · Live Cam', flag: '🇺🇸', region: 'Maritime & Ports', color: '#0284c7' },
  { id: 'cam-rotterdam-amazonehaven', channelId: 'UCv0wG9OEynMBWnoH1url0ig', name: 'Rotterdam · Amazonehaven', country: 'Netherlands · Port Cam', flag: '🇳🇱', region: 'Maritime & Ports', color: '#0ea5e9' },
  { id: 'cam-rotterdam-waterweg', channelId: 'UCv0wG9OEynMBWnoH1url0ig', name: 'Rotterdam · Nieuwe Waterweg', country: 'Netherlands · Port Cam', flag: '🇳🇱', region: 'Maritime & Ports', color: '#38bdf8' },
  // Verified Live Volcanoes & Cities
  { id: 'cam-kilauea', channelId: 'UCeXH8GZyV3sVqAr45AvupOA', name: 'Kīlauea Volcano (USGS)', country: 'Hawaii, USA · Live Cam', flag: '🇺🇸', region: 'Cities & Volcanoes', color: '#f97316' },
  { id: 'cam-semeru', channelId: 'UCaG0IHN1RMOZ4-U3wDXAkwA', name: 'Semeru Volcano 24/7 (afarTV)', country: 'Indonesia · Seismic Cam', flag: '🇮🇩', region: 'Cities & Volcanoes', color: '#ef4444' },
  { id: 'cam-mecca-kaaba', channelId: 'UCos52azQNBgW63_9uDJoPDA', name: 'Makkah Kaaba Live', country: 'Saudi Arabia · Official', flag: '🇸🇦', region: 'Cities & Volcanoes', color: '#10b981' },
  { id: 'cam-taipei-city', channelId: 'UCJLjpq7pTJRbP3vtx0LxB9Q', name: 'Taipei City Live Cam', country: 'Taiwan · 4K Live', flag: '🇹🇼', region: 'Cities & Volcanoes', color: '#22d3ee' },
  { id: 'cam-sydney-harbour', channelId: 'UCLav_kTu9PmAEChvGyrPbhQ', name: 'Sydney Harbour 24/7', country: 'Australia · Live Cam', flag: '🇦🇺', region: 'Cities & Volcanoes', color: '#3b82f6' },
  { id: 'cam-earthcam-live', channelId: 'UC6qrG3W8SMK0jior2olka3g', name: 'EarthCam Global Live', country: 'United States · Live Cam', flag: '🇺🇸', region: 'Cities & Volcanoes', color: '#6366f1' },
  // Verified Live Space Feeds
  { id: 'cam-iss-live', channelId: 'UCLA_DiR1FfKNvjuUpBHmylQ', name: 'ISS Live (NASA)', country: 'Orbital · Live Earth View', flag: '🌍', region: 'Space', color: '#a855f7' },
  { id: 'cam-starbase-live', channelId: 'UCSUu1lih2RifWkKtDOJdsBA', name: 'Starbase LIVE (NSF)', country: 'Texas, USA · SpaceX Cam', flag: '🇺🇸', region: 'Space', color: '#8b5cf6' }
];

const REGION_TABS = ['All', 'Global', 'Europe & UK', 'Americas', 'Middle East', 'Asia-Pacific', 'Africa', 'Maritime & Ports', 'Cities & Volcanoes', 'Space'];

function sendYtCommand(iframeEl, func, args = []) {
  try {
    iframeEl?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      '*'
    );
  } catch {}
}

function LiveStreamWindow({
  win,
  otherWindows,
  isMobile,
  anyDragging,
  onDraggingChange,
  onFocus,
  onUpdate,
  onClose,
  onSoloAudio
}) {
  const iframeRef = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const interactionRef = useRef(null);
  const [embedUrl, setEmbedUrl] = useState(null);
  const [hlsUrl, setHlsUrl] = useState(win.channel.streamType === 'hls' ? win.channel.hlsUrl || null : null);
  const [watchUrl, setWatchUrl] = useState(
    win.channel.streamType === 'hls'
      ? win.channel.hlsUrl || win.channel.sourceUrl || ''
      : `https://www.youtube.com/channel/${win.channel.channelId || win.channel.id}/live`
  );
  const [streamStatusMsg, setStreamStatusMsg] = useState(null);
  const [resolving, setResolving] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [qualityPref, setQualityPref] = useState('default');

  useEffect(() => {
    let alive = true;
    setResolving(true);
    setStreamStatusMsg(null);

    if (win.channel.streamType === 'hls' && win.channel.hlsUrl) {
      setEmbedUrl(null);
      setHlsUrl(win.channel.hlsUrl);
      setWatchUrl(win.channel.sourceUrl || win.channel.hlsUrl);
      setResolving(false);
      return () => {
        alive = false;
      };
    }

    const ytChannelId = win.channel.channelId || win.channel.id;
    fetch(`/api/live-news/resolve?channelId=${encodeURIComponent(ytChannelId)}&feedId=${encodeURIComponent(win.channel.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        if (d?.streamType === 'hls' && d?.hlsUrl) {
          setEmbedUrl(null);
          setHlsUrl(d.hlsUrl);
          setStreamStatusMsg(null);
        } else if (d?.isLive && d?.embedUrl && d?.ownerVerified !== false) {
          setHlsUrl(null);
          setEmbedUrl(d.embedUrl);
          setStreamStatusMsg(null);
        } else {
          setEmbedUrl(null);
          setHlsUrl(null);
          setStreamStatusMsg(d?.reason || `${win.channel.name} is currently off-air or embed-restricted on YouTube.`);
        }
        if (d?.watchUrl) setWatchUrl(d.watchUrl);
      })
      .catch(() => {
        if (!alive) return;
        if (win.channel.isCustom && win.channel.videoId) {
          setHlsUrl(null);
          setEmbedUrl(`https://www.youtube-nocookie.com/embed/${win.channel.videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0&modestbranding=1`);
          setStreamStatusMsg(null);
        } else {
          setEmbedUrl(null);
          setHlsUrl(null);
          setStreamStatusMsg('Unable to verify live YouTube broadcast right now.');
        }
      })
      .finally(() => {
        if (alive) setResolving(false);
      });
    return () => {
      alive = false;
    };
  }, [win.channel.id, win.channel.channelId, win.channel.hlsUrl, win.channel.streamType, win.channel.videoId, win.channel.isCustom, win.channel.sourceUrl, reloadTick, win.channel.name]);

  // Attach dynamically imported hls.js for direct .m3u8 live feeds
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!hlsUrl || !videoEl || win.minimized) return;
    let cancelled = false;
    if (hlsRef.current) {
      try { hlsRef.current.destroy(); } catch {}
      hlsRef.current = null;
    }
    if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = hlsUrl;
      videoEl.play().catch(() => {});
    } else {
      import('hls.js')
        .then((mod) => {
          if (cancelled || !videoRef.current) return;
          const Hls = mod.default || mod;
          if (Hls?.isSupported?.()) {
            const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
            hlsRef.current = hls;
            hls.loadSource(hlsUrl);
            hls.attachMedia(videoRef.current);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              if (!win.paused) videoRef.current?.play().catch(() => {});
            });
          } else {
            setStreamStatusMsg('HLS playback is not supported in this browser.');
          }
        })
        .catch(() => {
          if (!cancelled) setStreamStatusMsg('Failed to load HLS playback module.');
        });
    }
    return () => {
      cancelled = true;
      if (hlsRef.current) {
        try { hlsRef.current.destroy(); } catch {}
        hlsRef.current = null;
      }
    };
  }, [hlsUrl, win.minimized, reloadTick]);

  const applyAudioState = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.muted = Boolean(win.muted);
      videoRef.current.volume = Math.max(0, Math.min(1, (win.volume ?? 75) / 100));
    }
    if (!iframeRef.current) return;
    sendYtCommand(iframeRef.current, win.muted ? 'mute' : 'unMute');
    if (!win.muted) {
      sendYtCommand(iframeRef.current, 'setVolume', [win.volume ?? 75]);
    }
  }, [win.muted, win.volume]);

  // Apply mute/unmute & play/pause strictly via YouTube IFrame postMessage API (never reload stream)
  useEffect(() => {
    applyAudioState();
  }, [applyAudioState]);

  useEffect(() => {
    if (videoRef.current) {
      if (win.paused) videoRef.current.pause();
      else videoRef.current.play().catch(() => {});
    }
    if (!iframeRef.current) return;
    sendYtCommand(iframeRef.current, win.paused ? 'pauseVideo' : 'playVideo');
  }, [win.paused]);

  const startDrag = (e) => {
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('a')) return;
    if (e.cancelable) e.preventDefault();
    onFocus(win.channel.id);
    setIsInteracting(true);
    onDraggingChange?.(true);
    const point = e.touches?.[0] || e;
    interactionRef.current = {
      mode: 'drag',
      startX: point.clientX,
      startY: point.clientY,
      origX: win.x,
      origY: win.y
    };
  };

  const startResize = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    onFocus(win.channel.id);
    setIsInteracting(true);
    onDraggingChange?.(true);
    const point = e.touches?.[0] || e;
    interactionRef.current = {
      mode: 'resize',
      startX: point.clientX,
      startY: point.clientY,
      origW: win.width,
      origH: win.height
    };
  };

  useEffect(() => {
    const handleMove = (e) => {
      const act = interactionRef.current;
      if (!act) return;
      if (e.cancelable) e.preventDefault();
      const point = e.touches?.[0] || e;
      const dx = point.clientX - act.startX;
      const dy = point.clientY - act.startY;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

      if (act.mode === 'drag') {
        const rawX = Math.max(4, Math.min(vw - 120, act.origX + dx));
        const rawY = Math.max(44, Math.min(vh - 56, act.origY + dy));
        let nx = rawX;
        let ny = rawY;

        // Gentle magnetic edge snap (8px threshold, skipped when holding Shift or dragging apart)
        if (!e.shiftKey) {
          const SNAP = 8;
          for (const ow of otherWindows) {
            if (ow.minimized) continue;
            if (Math.abs(rawX - (ow.x + ow.width + 6)) < SNAP) nx = ow.x + ow.width + 6;
            else if (Math.abs((rawX + win.width + 6) - ow.x) < SNAP) nx = ow.x - win.width - 6;
            else if (Math.abs(rawX - ow.x) < SNAP) nx = ow.x;

            if (Math.abs(rawY - (ow.y + ow.height + 6)) < SNAP) ny = ow.y + ow.height + 6;
            else if (Math.abs((rawY + win.height + 6) - ow.y) < SNAP) ny = ow.y - win.height - 6;
            else if (Math.abs(rawY - ow.y) < SNAP) ny = ow.y;
          }
        }
        onUpdate(win.channel.id, { x: Math.round(nx), y: Math.round(ny) });
      } else if (act.mode === 'resize') {
        const nw = Math.max(isMobile ? 250 : 280, Math.min(vw - win.x - 8, act.origW + dx));
        const nh = Math.max(190, Math.min(vh - win.y - 8, act.origH + dy));
        onUpdate(win.channel.id, { width: Math.round(nw), height: Math.round(nh) });
      }
    };

    const handleEnd = () => {
      if (interactionRef.current) {
        interactionRef.current = null;
        setIsInteracting(false);
        onDraggingChange?.(false);
      }
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('touchcancel', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', handleEnd);
    };
  }, [win.channel.id, win.x, win.y, win.width, win.height, otherWindows, isMobile, onUpdate, onDraggingChange]);

  // Never depend on win.muted so toggling SOLO / Mute never mutates iframe src or reloads the stream
  const effectiveEmbedSrc = useMemo(() => {
    if (!embedUrl) return null;
    const url = new URL(embedUrl);
    if (win.captions) {
      url.searchParams.set('cc_load_policy', '1');
      url.searchParams.set('cc_lang_pref', 'en');
    } else {
      url.searchParams.delete('cc_load_policy');
    }
    url.searchParams.set('mute', '1');
    url.searchParams.set('controls', '0');
    url.searchParams.set('disablekb', '1');
    url.searchParams.set('fs', '0');
    url.searchParams.set('modestbranding', '1');
    url.searchParams.set('rel', '0');
    url.searchParams.set('iv_load_policy', '3');
    url.searchParams.set('playsinline', '1');
    url.searchParams.set('enablejsapi', '1');
    return url.toString();
  }, [embedUrl, win.captions]);

  const headerHeight = isMobile ? 38 : 32;
  const controlsHeight = win.minimized ? 0 : (isMobile ? 38 : 34);

  return (
    <div
      onMouseDown={() => onFocus(win.channel.id)}
      style={{
        position: 'fixed',
        left: `${win.x}px`,
        top: `${win.y}px`,
        width: `${win.minimized ? 250 : win.width}px`,
        height: `${win.minimized ? headerHeight : win.height}px`,
        zIndex: win.zIndex,
        background: 'var(--sov-panel-bg)',
        border: `1px solid ${win.channel.color || 'var(--sov-border)'}`,
        borderRadius: '10px',
        boxShadow: '0 18px 44px rgba(2, 6, 23, 0.45)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        userSelect: 'none'
      }}
    >
      {/* Draggable Title Bar */}
      <div
        onMouseDown={startDrag}
        onTouchStart={startDrag}
        style={{
          height: `${headerHeight}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          padding: isMobile ? '0 10px' : '0 8px',
          cursor: isInteracting ? 'grabbing' : 'grab',
          touchAction: 'none',
          borderBottom: win.minimized ? 'none' : '1px solid var(--sov-border)',
          background: 'rgba(15, 23, 42, 0.14)',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
          <GripHorizontal size={13} color="var(--sov-muted)" style={{ flexShrink: 0, opacity: 0.75 }} />
          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 6px #ef4444', flexShrink: 0 }} />
          <CountryFlag emoji={win.channel.flag} country={win.channel.country} size={15} />
          <span
            style={{
              fontSize: '10.5px',
              fontWeight: 800,
              color: 'var(--sov-text)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {win.channel.name}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => onUpdate(win.channel.id, { minimized: !win.minimized })}
            title={win.minimized ? 'Restore stream' : 'Minimize window'}
            style={{ background: 'transparent', border: 'none', color: 'var(--sov-muted)', cursor: 'pointer', padding: '3px', display: 'inline-flex' }}
          >
            <Minus size={12} />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdate(win.channel.id, {
                width: win.width > 460 ? (isMobile ? 310 : 380) : (isMobile ? Math.min(360, window.innerWidth - 16) : 560),
                height: win.height > 310 ? 255 : 365,
                minimized: false
              })
            }
            title="Toggle player size"
            style={{ background: 'transparent', border: 'none', color: 'var(--sov-muted)', cursor: 'pointer', padding: '3px', display: 'inline-flex' }}
          >
            {win.width > 460 ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
          <button
            type="button"
            onClick={() => onClose(win.channel.id)}
            title="Close stream"
            style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '3px', display: 'inline-flex' }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Embedded Live Video Viewport */}
      {!win.minimized && (
        <div style={{ position: 'relative', flex: 1, background: '#020617', minHeight: 0 }}>
          {resolving ? (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
              VERIFYING {win.channel.name.toUpperCase()} STREAM...
            </div>
          ) : hlsUrl ? (
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              <video
                ref={videoRef}
                playsInline
                autoPlay={!win.paused}
                muted={Boolean(win.muted)}
                onClick={() => {
                  setShowSettingsMenu(false);
                  onUpdate(win.channel.id, { paused: !win.paused });
                }}
                style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#020617', display: 'block', cursor: 'pointer' }}
              />
              {win.paused && (
                <div
                  onClick={() => onUpdate(win.channel.id, { paused: false })}
                  style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(2, 6, 23, 0.35)', cursor: 'pointer' }}
                >
                  <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.85)', border: '1px solid var(--sov-accent)', color: 'var(--sov-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Play size={18} />
                  </div>
                </div>
              )}
            </div>
          ) : !effectiveEmbedSrc ? (
            <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '14px', textAlign: 'center', color: '#cbd5e1' }}>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#f87171', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                STREAM OFF-AIR OR EMBED-BLOCKED
              </div>
              <div style={{ fontSize: '10.5px', color: '#94a3b8', maxWidth: '280px', lineHeight: 1.4 }}>
                {streamStatusMsg || 'Owner-verification blocked playback of an unverified or off-air feed.'}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={() => setReloadTick((n) => n + 1)}
                  style={{ background: 'rgba(56,189,248,0.16)', border: '1px solid #38bdf8', color: '#38bdf8', borderRadius: '5px', padding: '4px 10px', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Retry Verification
                </button>
              </div>
            </div>
          ) : (
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              <iframe
                key={`${win.channel.id}-${win.captions ? 'cc1' : 'cc0'}-${reloadTick}`}
                ref={iframeRef}
                src={effectiveEmbedSrc}
                onLoad={() => setTimeout(applyAudioState, 400)}
                title={`${win.channel.name} Live Stream`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  display: 'block',
                  pointerEvents: 'none'
                }}
              />
              {/* Hover & click shield prevents YouTube native hover controls / outbound links */}
              <div
                onClick={() => {
                  setShowSettingsMenu(false);
                  onUpdate(win.channel.id, { paused: !win.paused });
                }}
                onDoubleClick={() =>
                  onUpdate(win.channel.id, {
                    width: win.width > 460 ? (isMobile ? 310 : 380) : (isMobile ? Math.min(360, window.innerWidth - 16) : 560),
                    height: win.height > 310 ? 255 : 365,
                    minimized: false
                  })
                }
                title={win.paused ? 'Click to resume live stream' : 'Click to pause · Double-click to resize'}
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 2,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: win.paused ? 'rgba(2, 6, 23, 0.35)' : 'transparent'
                }}
              >
                {win.paused && (
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      background: 'rgba(15, 23, 42, 0.85)',
                      border: '1px solid var(--sov-accent)',
                      color: 'var(--sov-accent)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.5)'
                    }}
                  >
                    <Play size={18} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Embedded Video Controls & Resize Handle */}
      {!win.minimized && (
        <div
          style={{
            height: `${controlsHeight}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            padding: isMobile ? '0 26px 0 8px' : '0 22px 0 8px',
            borderTop: '1px solid var(--sov-border)',
            background: 'var(--sov-card-bg)',
            flexShrink: 0,
            position: 'relative',
            overflowX: 'auto',
            scrollbarWidth: 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <button
              type="button"
              onClick={() => onUpdate(win.channel.id, { paused: !win.paused })}
              title={win.paused ? 'Play' : 'Pause'}
              style={{
                background: 'var(--sov-accent-soft)',
                border: '1px solid var(--sov-accent)',
                color: 'var(--sov-accent)',
                borderRadius: '4px',
                padding: '3px 6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '9.5px',
                fontWeight: 700
              }}
            >
              {win.paused ? <Play size={11} /> : <Pause size={11} />}
            </button>

            <button
              type="button"
              onClick={() => onUpdate(win.channel.id, { muted: !win.muted })}
              title={win.muted ? 'Unmute audio' : 'Mute audio'}
              style={{
                background: win.muted ? 'transparent' : 'rgba(16, 185, 129, 0.16)',
                border: `1px solid ${win.muted ? 'var(--sov-border)' : '#10b981'}`,
                color: win.muted ? 'var(--sov-muted)' : '#10b981',
                borderRadius: '4px',
                padding: '3px 6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              {win.muted ? <VolumeX size={11} /> : <Volume2 size={11} />}
            </button>

            <input
              type="range"
              min={0}
              max={100}
              value={win.muted ? 0 : (win.volume ?? 75)}
              onChange={(e) => {
                const vol = Number(e.target.value);
                onUpdate(win.channel.id, { volume: vol, muted: vol === 0 });
              }}
              title="Audio volume"
              style={{ width: '48px', accentColor: 'var(--sov-accent)', cursor: 'pointer' }}
            />

            <button
              type="button"
              onClick={() => onSoloAudio(win.channel.id)}
              title="Solo this channel audio (mutes all other news windows)"
              style={{
                background: !win.muted && otherWindows.every((o) => o.muted) && otherWindows.length > 0 ? 'rgba(245, 158, 11, 0.2)' : 'transparent',
                border: '1px solid var(--sov-border)',
                color: 'var(--sov-text)',
                borderRadius: '4px',
                padding: '2px 5px',
                fontSize: '9px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <Headphones size={10} /> SOLO
            </button>

            <button
              type="button"
              onClick={() => onUpdate(win.channel.id, { captions: !win.captions })}
              title="Toggle Closed Captions (CC)"
              style={{
                background: win.captions ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                border: `1px solid ${win.captions ? '#38bdf8' : 'var(--sov-border)'}`,
                color: win.captions ? '#38bdf8' : 'var(--sov-muted)',
                borderRadius: '4px',
                padding: '2px 5px',
                fontSize: '9px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px'
              }}
            >
              <Subtitles size={10} /> CC
            </button>

            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              title="Refresh live broadcast"
              style={{
                background: 'transparent',
                border: '1px solid var(--sov-border)',
                color: 'var(--sov-muted)',
                borderRadius: '4px',
                padding: '3px',
                cursor: 'pointer',
                display: 'inline-flex'
              }}
            >
              <RefreshCw size={10} />
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsMenu((s) => !s)}
              title="Stream Settings (Quality, CC, Live Sync)"
              style={{
                background: showSettingsMenu ? 'var(--sov-accent-soft)' : 'transparent',
                border: `1px solid ${showSettingsMenu ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
                color: showSettingsMenu ? 'var(--sov-accent)' : 'var(--sov-muted)',
                borderRadius: '4px',
                padding: '3px',
                cursor: 'pointer',
                display: 'inline-flex'
              }}
            >
              <Settings size={10} />
            </button>
          </div>

          {showSettingsMenu && (
            <div
              style={{
                position: 'absolute',
                left: '8px',
                bottom: `${controlsHeight + 6}px`,
                minWidth: '175px',
                background: 'var(--sov-panel-bg)',
                border: '1px solid var(--sov-border)',
                borderRadius: '9px',
                padding: '8px',
                boxShadow: '0 14px 36px rgba(2, 6, 23, 0.55)',
                zIndex: 15,
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ fontSize: '9px', fontWeight: 800, color: 'var(--sov-muted)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                Stream Quality
              </div>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {[
                  { id: 'default', label: 'Auto' },
                  { id: 'hd1080', label: '1080p' },
                  { id: 'hd720', label: '720p' },
                  { id: 'large', label: '480p' },
                  { id: 'medium', label: '360p' }
                ].map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setQualityPref(q.id);
                      sendYtCommand(iframeRef.current, 'setPlaybackQuality', [q.id]);
                      setShowSettingsMenu(false);
                    }}
                    style={{
                      padding: '2px 6px',
                      borderRadius: '5px',
                      border: `1px solid ${qualityPref === q.id ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
                      background: qualityPref === q.id ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
                      color: qualityPref === q.id ? 'var(--sov-accent)' : 'var(--sov-text)',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <div style={{ height: '1px', background: 'var(--sov-border)' }} />
              <div style={{ display: 'flex', gap: '5px' }}>
                <button
                  type="button"
                  onClick={() => {
                    onUpdate(win.channel.id, { captions: !win.captions });
                    setShowSettingsMenu(false);
                  }}
                  style={{
                    flex: 1,
                    padding: '4px 6px',
                    borderRadius: '5px',
                    border: '1px solid var(--sov-border)',
                    background: 'var(--sov-card-bg)',
                    color: 'var(--sov-text)',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {win.captions ? 'CC: On' : 'CC: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReloadTick((n) => n + 1);
                    setShowSettingsMenu(false);
                  }}
                  style={{
                    flex: 1,
                    padding: '4px 6px',
                    borderRadius: '5px',
                    border: '1px solid var(--sov-border)',
                    background: 'var(--sov-card-bg)',
                    color: 'var(--sov-accent)',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Live Sync
                </button>
              </div>
            </div>
          )}

          <span style={{ fontSize: '8.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {win.channel.country}
          </span>

          {/* Resize Handle (bottom-right corner) */}
          <div
            onMouseDown={startResize}
            onTouchStart={startResize}
            title="Drag to resize window"
            style={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              width: isMobile ? '26px' : '20px',
              height: isMobile ? '26px' : '20px',
              cursor: 'nwse-resize',
              touchAction: 'none',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'flex-end',
              padding: '3px',
              color: 'var(--sov-accent)',
              fontSize: '11px',
              fontWeight: 900
            }}
          >
            ◢
          </div>
        </div>
      )}
    </div>
  );
}

export default function LiveWorldNewsManager({ isDirectoryOpen, onCloseDirectory, isMobile = false }) {
  const [windows, setWindows] = useState([]);
  const [regionFilter, setRegionFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [anyDragging, setAnyDragging] = useState(false);
  const [customChannels, setCustomChannels] = useState([]);
  const topZRef = useRef(9600);

  const loadCustomCatalog = useCallback(() => {
    let localPreview = [];
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('sovdash_custom_live_streams_v1') : null;
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) localPreview = parsed.filter((s) => s && s.enabled !== false);
    } catch {}

    fetch('/api/live-news/catalog', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const merged = new Map();
        const remoteList = Array.isArray(d?.customStreams) ? d.customStreams : [];
        for (const s of [...remoteList, ...localPreview]) {
          if (s?.id && s.enabled !== false) merged.set(s.id, s);
        }
        setCustomChannels(Array.from(merged.values()));
      })
      .catch(() => {
        if (localPreview.length > 0) setCustomChannels(localPreview);
      });
  }, []);

  useEffect(() => {
    loadCustomCatalog();
    const onUpdated = () => loadCustomCatalog();
    if (typeof window !== 'undefined') {
      window.addEventListener('sovdash:custom-streams-updated', onUpdated);
      return () => window.removeEventListener('sovdash:custom-streams-updated', onUpdated);
    }
  }, [loadCustomCatalog]);

  useEffect(() => {
    if (isDirectoryOpen) loadCustomCatalog();
  }, [isDirectoryOpen, loadCustomCatalog]);

  const allChannels = useMemo(() => {
    const seen = new Set(LIVE_NEWS_CHANNELS.map((c) => c.id));
    const extras = customChannels.filter((c) => c?.id && !seen.has(c.id));
    return [...LIVE_NEWS_CHANNELS, ...extras];
  }, [customChannels]);

  const bringToFront = useCallback((channelId) => {
    topZRef.current += 1;
    const nextZ = topZRef.current;
    setWindows((prev) => prev.map((w) => (w.channel.id === channelId ? { ...w, zIndex: nextZ } : w)));
  }, []);

  const toggleChannelWindow = useCallback((channel) => {
    setWindows((prev) => {
      const exists = prev.find((w) => w.channel.id === channel.id);
      if (exists) {
        return prev.filter((w) => w.channel.id !== channel.id);
      }
      topZRef.current += 1;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      const winW = isMobile ? Math.min(340, vw - 16) : 390;
      const winH = isMobile ? 235 : 265;
      const idx = prev.length;
      const col = idx % 2;
      const row = Math.floor(idx / 2) % 3;
      const baseX = isMobile ? 8 : Math.min(vw - winW - 16, 48 + col * (winW + 10));
      const baseY = Math.min(vh - winH - 16, 78 + row * (winH + 10));
      return [
        ...prev,
        {
          channel,
          x: Math.max(8, baseX),
          y: Math.max(54, baseY),
          width: winW,
          height: winH,
          zIndex: topZRef.current,
          muted: prev.length > 0, // First stream can easily unmute, additional streams start muted to prevent cacophony
          volume: 75,
          paused: false,
          captions: false,
          minimized: false
        }
      ];
    });
  }, [isMobile]);

  const updateWindow = useCallback((channelId, patch) => {
    setWindows((prev) => prev.map((w) => (w.channel.id === channelId ? { ...w, ...patch } : w)));
  }, []);

  const closeWindow = useCallback((channelId) => {
    setWindows((prev) => prev.filter((w) => w.channel.id !== channelId));
  }, []);

  const soloAudio = useCallback((channelId) => {
    setWindows((prev) =>
      prev.map((w) => ({
        ...w,
        muted: w.channel.id !== channelId
      }))
    );
  }, []);

  const snapGridAll = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setWindows((prev) => {
      if (prev.length === 0) return prev;
      const cols = isMobile ? 1 : prev.length <= 2 ? prev.length : prev.length <= 4 ? 2 : 3;
      const rows = Math.ceil(prev.length / cols);
      const pad = 10;
      const startY = 74;
      const availW = vw - pad * (cols + 1);
      const availH = vh - startY - pad * (rows + 1);
      const wW = Math.max(260, Math.floor(availW / cols));
      const wH = Math.max(195, Math.min(340, Math.floor(availH / rows)));
      return prev.map((w, i) => ({
        ...w,
        minimized: false,
        x: pad + (i % cols) * (wW + pad),
        y: startY + Math.floor(i / cols) * (wH + pad),
        width: wW,
        height: wH
      }));
    });
  }, [isMobile]);

  const filteredChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allChannels.filter((c) => {
      if (regionFilter !== 'All' && c.region !== regionFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.country} ${c.region}`.toLowerCase().includes(q);
    });
  }, [allChannels, regionFilter, query]);

  return (
    <>
      {/* Broadcast Directory Panel */}
      {isDirectoryOpen && (
        <div
          className="sov-panel-shell"
          style={{
            position: 'fixed',
            top: isMobile ? '54px' : '74px',
            right: isMobile ? '8px' : '22px',
            width: isMobile ? 'calc(100vw - 16px)' : '440px',
            maxHeight: '78vh',
            zIndex: 9850,
            background: 'var(--sov-panel-bg)',
            border: '1px solid var(--sov-border)',
            borderRadius: '12px',
            boxShadow: 'var(--sov-shadow)',
            backdropFilter: 'blur(14px)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          {/* Directory Header */}
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--sov-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tv size={16} color="#ef4444" />
              <div>
                <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)', letterSpacing: '0.03em' }}>
                  LIVE WORLD NEWS CHANNELS ({allChannels.length})
                </div>
                <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)' }}>
                  Click multiple channels to open simultaneous draggable &amp; snap-dockable players
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseDirectory}
              title="Close channel list (open players stay visible)"
              style={{ background: 'transparent', border: 'none', color: 'var(--sov-muted)', cursor: 'pointer', padding: '4px' }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Multi-Window Control Toolbar */}
          {windows.length > 0 && (
            <div style={{ padding: '7px 12px', borderBottom: '1px solid var(--sov-border)', background: 'rgba(239, 68, 68, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '10px', fontWeight: 800, color: '#ef4444', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                ● {windows.length} ACTIVE STREAM{windows.length > 1 ? 'S' : ''}
              </span>
              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={snapGridAll}
                  style={{ background: 'var(--sov-accent-soft)', border: '1px solid var(--sov-accent)', color: 'var(--sov-accent)', borderRadius: '5px', padding: '3px 7px', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Grid size={11} /> Snap Dock Wall
                </button>
                <button
                  type="button"
                  onClick={() => setWindows((p) => p.map((w) => ({ ...w, muted: true })))}
                  style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-text)', borderRadius: '5px', padding: '3px 7px', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Mute All
                </button>
                <button
                  type="button"
                  onClick={() => setWindows([])}
                  style={{ background: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.45)', color: '#ef4444', borderRadius: '5px', padding: '3px 7px', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Close All
                </button>
              </div>
            </div>
          )}

          {/* Search & Region Filter Bar */}
          <div style={{ padding: '9px 12px', borderBottom: '1px solid var(--sov-border)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '5px 9px' }}>
              <Search size={13} color="var(--sov-muted)" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country or broadcaster (e.g. France, NHK, WION)..."
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--sov-text)', fontSize: '11px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '2px' }}>
              {REGION_TABS.map((reg) => {
                const active = regionFilter === reg;
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegionFilter(reg)}
                    style={{
                      background: active ? 'var(--sov-accent-soft)' : 'transparent',
                      border: `1px solid ${active ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
                      color: active ? 'var(--sov-accent)' : 'var(--sov-muted)',
                      borderRadius: '999px',
                      padding: '2px 8px',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer'
                    }}
                  >
                    {reg}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Broadcaster List */}
          <div style={{ padding: '10px 12px', overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr', gap: '6px' }}>
            {filteredChannels.map((ch) => {
              const isOpen = windows.some((w) => w.channel.id === ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => toggleChannelWindow(ch)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: isOpen ? `${ch.color}1e` : 'var(--sov-card-bg)',
                    border: `1px solid ${isOpen ? ch.color : 'var(--sov-border)'}`,
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                    <CountryFlag emoji={ch.flag} country={ch.country} size={18} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--sov-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {ch.name}
                      </div>
                      <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)' }}>
                        {ch.country} · {ch.region}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '9px',
                      fontWeight: 800,
                      fontFamily: 'var(--font-jetbrains-fallback)',
                      padding: '3px 8px',
                      borderRadius: '999px',
                      background: isOpen ? '#ef4444' : 'var(--sov-accent-soft)',
                      color: isOpen ? '#ffffff' : 'var(--sov-accent)',
                      flexShrink: 0
                    }}
                  >
                    {isOpen ? 'OPEN ✓' : '+ WATCH'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Simultaneous Floating Multi-Window Broadcast Players */}
      {windows.map((win) => (
        <LiveStreamWindow
          key={win.channel.id}
          win={win}
          otherWindows={windows.filter((o) => o.channel.id !== win.channel.id)}
          isMobile={isMobile}
          anyDragging={anyDragging}
          onDraggingChange={setAnyDragging}
          onFocus={bringToFront}
          onUpdate={updateWindow}
          onClose={closeWindow}
          onSoloAudio={soloAudio}
        />
      ))}
    </>
  );
}
