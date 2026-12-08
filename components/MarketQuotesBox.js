'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  DollarSign,
  Search,
  Star,
  ArrowLeft,
  CandlestickChart,
  LineChart,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  Lock,
  MapPin,
  GitCompare,
  Download,
  Scale,
  ExternalLink
} from 'lucide-react';
import WidgetInfoTooltip from './WidgetInfoTooltip';

const TICKER_CASELAW_HINTS = {
  GOOGL: ['Google', 'Alphabet', 'Gemini', 'YouTube'],
  GOOG: ['Google', 'Alphabet', 'Gemini', 'YouTube'],
  META: ['Meta', 'Facebook', 'LLaMA'],
  MSFT: ['Microsoft', 'OpenAI'],
  NVDA: ['Nvidia', 'AI'],
  AMZN: ['Amazon', 'Anthropic', 'Clearview'],
  AAPL: ['Apple', 'AI'],
  TSLA: ['xAI', 'Autonomous'],
  ORCL: ['Oracle'],
  PLTR: ['Palantir', 'Biometric'],
  TSM: ['Taiwan', 'Copyright'],
  ASML: ['Netherlands', 'SyRI'],
  BIDU: ['Beijing', 'China'],
  BABA: ['China', 'Hangzhou'],
  'ACN': ['Clearview', 'Content Moderator']
};

const CATEGORIES = ['All', 'Watchlist', 'Indices', 'AI', 'Energy', 'Defense', 'Macro', 'FX', 'Crypto'];
const RANGES = ['1D', '5D', '1M', '3M', '6M', '1Y', '5Y'];
const GUEST_WATCHLIST_KEY = 'sovdash_market_watchlist_v1';
const COMPARE_PEERS = [
  { ticker: '^GSPC', label: 'S&P 500' },
  { ticker: 'NVDA', label: 'NVIDIA' },
  { ticker: 'TSM', label: 'TSMC' },
  { ticker: 'ASML', label: 'ASML' },
  { ticker: 'CEG', label: 'Constellation' },
  { ticker: '^VIX', label: 'VIX' },
  { ticker: 'GC=F', label: 'Gold' },
  { ticker: 'BZ=F', label: 'Brent Oil' },
  { ticker: 'BTC-USD', label: 'Bitcoin' }
];

const GEO_ANCHORS = {
  '^GSPC': { lat: 40.7069, lon: -74.0113, label: 'NYSE · Wall Street, US' },
  '^IXIC': { lat: 40.7563, lon: -73.9865, label: 'NASDAQ · New York, US' },
  '^FTSE': { lat: 51.5145, lon: -0.0987, label: 'LSE · London, UK' },
  '^N225': { lat: 35.6812, lon: 139.7782, label: 'TSE · Tokyo, Japan' },
  '000001.SS': { lat: 31.2397, lon: 121.4998, label: 'SSE · Shanghai, China' },
  'NVDA': { lat: 37.3708, lon: -121.9669, label: 'NVIDIA HQ · Santa Clara, CA' },
  'TSM': { lat: 24.7736, lon: 121.0113, label: 'TSMC Fab 18 · Hsinchu, Taiwan' },
  'ASML': { lat: 51.4063, lon: 5.4148, label: 'ASML EUV Campus · Veldhoven, NL' },
  'MSFT': { lat: 47.6423, lon: -122.1369, label: 'Microsoft · Redmond, WA' },
  'GOOGL': { lat: 37.4220, lon: -122.0841, label: 'Google · Mountain View, CA' },
  'AAPL': { lat: 37.3346, lon: -122.0090, label: 'Apple Park · Cupertino, CA' },
  'META': { lat: 37.4848, lon: -122.1484, label: 'Meta · Menlo Park, CA' },
  'AMD': { lat: 37.3827, lon: -121.9701, label: 'AMD HQ · Santa Clara, CA' },
  'PLTR': { lat: 39.7525, lon: -104.9995, label: 'Palantir · Denver, CO' },
  'LMT': { lat: 39.0315, lon: -77.1436, label: 'Lockheed Martin · Bethesda, MD' },
  'ITA': { lat: 38.8719, lon: -77.0563, label: 'US Defense Corridor · Washington DC' },
  'BZ=F': { lat: 26.5667, lon: 56.2500, label: 'Strait of Hormuz · Brent Corridor' },
  'CL=F': { lat: 35.9849, lon: -96.7669, label: 'Cushing Hub · WTI Crude, US' },
  'GC=F': { lat: 51.5136, lon: -0.0890, label: 'LBMA Gold Clearing · London' }
};

function formatPrice(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return '—';
  if (Math.abs(num) >= 1000) return num.toLocaleString(undefined, { maximumFractionDigits: 0 });
  if (Math.abs(num) >= 10) return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

function formatVol(val) {
  const n = Number(val) || 0;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function formatAxisTime(tsMs, range) {
  const d = new Date(tsMs);
  if (range === '1D') {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (range === '5D') {
    return d.toLocaleDateString([], { weekday: 'short', day: 'numeric' });
  }
  if (range === '5Y') {
    return d.toLocaleDateString([], { month: 'short', year: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function MarketProChart({
  candles,
  compareCandles = null,
  compareTicker = '',
  range,
  chartType,
  showSma,
  showEma = false,
  showBollinger = false,
  showRsi = false,
  showVolume,
  isPositive,
  onHoverCandle
}) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const [hoverIdx, setHoverIdx] = useState(null);

  const isCompareMode = Boolean(compareTicker && Array.isArray(compareCandles) && compareCandles.length > 1);

  const { sma20, bbUpper, bbLower } = useMemo(() => {
    if ((!showSma && !showBollinger) || !candles.length || isCompareMode) {
      return { sma20: [], bbUpper: [], bbLower: [] };
    }
    const n = candles.length;
    const sma = new Array(n).fill(null);
    const upper = new Array(n).fill(null);
    const lower = new Array(n).fill(null);
    const period = Math.min(20, Math.max(5, Math.floor(n / 4)));
    for (let i = period - 1; i < n; i++) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += candles[j].c;
      const mean = sum / period;
      sma[i] = mean;
      if (showBollinger) {
        let sq = 0;
        for (let j = i - period + 1; j <= i; j++) {
          const d = candles[j].c - mean;
          sq += d * d;
        }
        const std = Math.sqrt(sq / period);
        upper[i] = mean + 2 * std;
        lower[i] = mean - 2 * std;
      }
    }
    return { sma20: sma, bbUpper: upper, bbLower: lower };
  }, [candles, showSma, showBollinger, isCompareMode]);

  const ema12 = useMemo(() => {
    if (!showEma || !candles.length || isCompareMode) return [];
    const period = Math.min(12, Math.max(4, Math.floor(candles.length / 5)));
    const k = 2 / (period + 1);
    const out = new Array(candles.length).fill(null);
    let prev = candles[0].c;
    out[0] = prev;
    for (let i = 1; i < candles.length; i++) {
      prev = candles[i].c * k + prev * (1 - k);
      out[i] = prev;
    }
    return out;
  }, [candles, showEma, isCompareMode]);

  const rsi14 = useMemo(() => {
    if (!showRsi || candles.length < 6) return [];
    const period = Math.min(14, Math.max(4, Math.floor(candles.length / 4)));
    const out = new Array(candles.length).fill(null);
    let avgGain = 0;
    let avgLoss = 0;
    for (let i = 1; i <= period && i < candles.length; i++) {
      const diff = candles[i].c - candles[i - 1].c;
      if (diff >= 0) avgGain += diff;
      else avgLoss -= diff;
    }
    avgGain /= period;
    avgLoss /= period;
    if (period < candles.length) {
      out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    for (let i = period + 1; i < candles.length; i++) {
      const diff = candles[i].c - candles[i - 1].c;
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
  }, [candles, showRsi]);

  // Align peer compare series by nearest timestamp and normalize both to % return from first bar
  const alignedComparePct = useMemo(() => {
    if (!isCompareMode || !candles.length) return [];
    const basePeer = compareCandles[0]?.c || 1;
    let pIdx = 0;
    return candles.map((c) => {
      while (pIdx + 1 < compareCandles.length && compareCandles[pIdx + 1].t <= c.t) {
        pIdx++;
      }
      const pc = compareCandles[pIdx]?.c ?? basePeer;
      return ((pc - basePeer) / basePeer) * 100;
    });
  }, [candles, compareCandles, isCompareMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const w = wrap.clientWidth || 420;
    const h = wrap.clientHeight || 220;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!candles || candles.length === 0) {
      ctx.restore();
      return;
    }

    const styles = getComputedStyle(document.documentElement);
    const mutedCol = styles.getPropertyValue('--sov-muted').trim() || '#94a3b8';
    const borderCol = styles.getPropertyValue('--sov-border').trim() || 'rgba(148,163,184,0.22)';
    const accentCol = styles.getPropertyValue('--sov-accent').trim() || '#0ea5e9';

    const padLeft = 8;
    const padRight = 56;
    const padTop = 12;
    const padBottom = 22;
    const plotW = Math.max(40, w - padLeft - padRight);
    const totalPlotH = Math.max(40, h - padTop - padBottom);
    const rsiH = showRsi ? 42 : 0;
    const rsiGap = showRsi ? 8 : 0;
    const mainH = totalPlotH - rsiH - rsiGap;
    const volH = showVolume && !isCompareMode ? Math.round(mainH * 0.2) : 0;
    const priceH = mainH - volH - (volH > 0 ? 6 : 0);

    const basePrimary = candles[0]?.c || 1;
    const primaryPct = isCompareMode ? candles.map((c) => ((c.c - basePrimary) / basePrimary) * 100) : null;

    let minP = Infinity;
    let maxP = -Infinity;
    let maxVol = 0;
    if (isCompareMode) {
      for (let i = 0; i < candles.length; i++) {
        const v1 = primaryPct[i];
        const v2 = alignedComparePct[i] ?? 0;
        if (v1 < minP) minP = v1;
        if (v1 > maxP) maxP = v1;
        if (v2 < minP) minP = v2;
        if (v2 > maxP) maxP = v2;
      }
    } else {
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        if (c.l < minP) minP = c.l;
        if (c.h > maxP) maxP = c.h;
        if (bbLower[i] != null && bbLower[i] < minP) minP = bbLower[i];
        if (bbUpper[i] != null && bbUpper[i] > maxP) maxP = bbUpper[i];
        if (c.v > maxVol) maxVol = c.v;
      }
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP)) {
      ctx.restore();
      return;
    }
    const span = Math.max(maxP - minP, isCompareMode ? 0.8 : (maxP * 0.004 || 0.01));
    const lo = minP - span * 0.08;
    const hi = maxP + span * 0.08;

    const n = candles.length;
    const stepX = n > 1 ? plotW / n : plotW;
    const xOf = (idx) => padLeft + (idx + 0.5) * stepX;
    const yOf = (val) => padTop + (1 - (val - lo) / (hi - lo)) * priceH;

    // 1. Subtle horizontal gridlines & right-axis labels (Price OR % Return)
    ctx.font = '600 9.5px var(--font-jetbrains-fallback), monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const gridSteps = 4;
    for (let g = 0; g <= gridSteps; g++) {
      const frac = g / gridSteps;
      const y = padTop + frac * priceH;
      const val = hi - frac * (hi - lo);
      ctx.strokeStyle = borderCol;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.globalAlpha = 0.85;
      ctx.fillStyle = mutedCol;
      const lbl = isCompareMode ? `${val >= 0 ? '+' : ''}${val.toFixed(1)}%` : formatPrice(val);
      ctx.fillText(lbl, padLeft + plotW + 6, y);
    }
    ctx.globalAlpha = 1;

    // Zero baseline in % compare mode
    if (isCompareMode && lo < 0 && hi > 0) {
      const y0 = yOf(0);
      ctx.save();
      ctx.strokeStyle = mutedCol;
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(padLeft, y0);
      ctx.lineTo(padLeft + plotW, y0);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Bottom time axis labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const tickCount = Math.min(5, Math.max(2, Math.floor(plotW / 80)));
    for (let t = 0; t < tickCount; t++) {
      const idx = Math.min(n - 1, Math.round((t / Math.max(1, tickCount - 1)) * (n - 1)));
      const x = xOf(idx);
      ctx.fillStyle = mutedCol;
      ctx.fillText(formatAxisTime(candles[idx].t, range), x, padTop + totalPlotH + 5);
    }

    // 3. Volume Histogram Bars
    if (volH > 6 && maxVol > 0) {
      const volBaseY = padTop + mainH;
      const barW = Math.max(1.4, Math.min(10, stepX * 0.65));
      for (let i = 0; i < n; i++) {
        const c = candles[i];
        if (!c.v) continue;
        const bh = (c.v / maxVol) * volH;
        const up = c.c >= c.o;
        ctx.fillStyle = up ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.28)';
        ctx.fillRect(xOf(i) - barW / 2, volBaseY - bh, barW, bh);
      }
    }

    const upCol = '#10b981';
    const downCol = '#ef4444';

    // 3B. Optional Bollinger Band Shaded Envelope (20, 2σ)
    if (showBollinger && !isCompareMode && bbUpper.length) {
      ctx.save();
      ctx.beginPath();
      let firstIdx = -1;
      for (let i = 0; i < n; i++) {
        if (bbUpper[i] == null) continue;
        if (firstIdx < 0) { firstIdx = i; ctx.moveTo(xOf(i), yOf(bbUpper[i])); }
        else ctx.lineTo(xOf(i), yOf(bbUpper[i]));
      }
      if (firstIdx >= 0) {
        for (let i = n - 1; i >= firstIdx; i--) {
          if (bbLower[i] == null) continue;
          ctx.lineTo(xOf(i), yOf(bbLower[i]));
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
        ctx.fill();

        const strokeBand = (arr) => {
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < n; i++) {
            if (arr[i] == null) continue;
            if (!started) { ctx.moveTo(xOf(i), yOf(arr[i])); started = true; }
            else ctx.lineTo(xOf(i), yOf(arr[i]));
          }
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
          ctx.lineWidth = 1.0;
          ctx.stroke();
        };
        strokeBand(bbUpper);
        strokeBand(bbLower);
      }
      ctx.restore();
    }

    // 4. Primary Price Series (Normalized % Compare OR OHLC Candlesticks OR Area Line)
    if (isCompareMode) {
      // Primary normalized % return
      const lineCol = isPositive ? upCol : downCol;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = xOf(i);
        const y = yOf(primaryPct[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2.1;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Peer compare normalized % return (purple luminous line)
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = xOf(i);
        const y = yOf(alignedComparePct[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (chartType === 'candles') {
      const bodyW = Math.max(2.2, Math.min(12, stepX * 0.68));
      for (let i = 0; i < n; i++) {
        const c = candles[i];
        const x = xOf(i);
        const yO = yOf(c.o);
        const yC = yOf(c.c);
        const yH = yOf(c.h);
        const yL = yOf(c.l);
        const up = c.c >= c.o;
        const col = up ? upCol : downCol;

        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1, Math.min(1.6, bodyW * 0.2));
        ctx.beginPath();
        ctx.moveTo(x, yH);
        ctx.lineTo(x, yL);
        ctx.stroke();

        const top = Math.min(yO, yC);
        const height = Math.max(1.5, Math.abs(yC - yO));
        ctx.fillStyle = col;
        ctx.fillRect(x - bodyW / 2, top, bodyW, height);
      }
    } else {
      const lineCol = isPositive ? upCol : downCol;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = xOf(i);
        const y = yOf(candles[i].c);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.lineTo(xOf(n - 1), padTop + priceH);
      ctx.lineTo(xOf(0), padTop + priceH);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padTop, 0, padTop + priceH);
      grad.addColorStop(0, isPositive ? 'rgba(16, 185, 129, 0.26)' : 'rgba(239, 68, 68, 0.24)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // 5. Optional SMA 20 & EMA 12 Overlays
    if (showSma && !isCompareMode && sma20.length) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < n; i++) {
        if (sma20[i] == null) continue;
        const x = xOf(i);
        const y = yOf(sma20[i]);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (showEma && !isCompareMode && ema12.length) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < n; i++) {
        if (ema12[i] == null) continue;
        const x = xOf(i);
        const y = yOf(ema12[i]);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.35;
      ctx.stroke();
    }

    // 5B. Optional RSI (14) Momentum Sub-Oscillator Panel
    if (showRsi && rsi14.length) {
      const rsiTop = padTop + mainH + rsiGap;
      const yRsi = (val) => rsiTop + (1 - Math.max(0, Math.min(100, val)) / 100) * rsiH;

      ctx.save();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.fillRect(padLeft, rsiTop, plotW, rsiH);

      // 70 / 30 overbought-oversold reference lines
      ctx.strokeStyle = borderCol;
      ctx.setLineDash([2, 3]);
      ctx.lineWidth = 0.8;
      [70, 30].forEach((lvl) => {
        const y = yRsi(lvl);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();
        ctx.fillStyle = mutedCol;
        ctx.font = '600 8px var(--font-jetbrains-fallback), monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${lvl}`, padLeft + plotW + 6, y);
      });
      ctx.setLineDash([]);

      // RSI Curve
      ctx.beginPath();
      let started = false;
      let latestRsi = null;
      for (let i = 0; i < n; i++) {
        if (rsi14[i] == null) continue;
        latestRsi = rsi14[i];
        const x = xOf(i);
        const y = yRsi(rsi14[i]);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.45;
      ctx.stroke();

      if (latestRsi != null) {
        const curRsi = hoverIdx != null && rsi14[hoverIdx] != null ? rsi14[hoverIdx] : latestRsi;
        ctx.fillStyle = curRsi >= 70 ? '#ef4444' : curRsi <= 30 ? '#10b981' : '#c084fc';
        ctx.font = '800 8.5px var(--font-jetbrains-fallback), monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`RSI ${curRsi.toFixed(1)}`, padLeft + 4, rsiTop + 2);
      }
      ctx.restore();
    }

    // 6. Interactive Crosshair + Price / % Tag
    if (hoverIdx !== null && candles[hoverIdx]) {
      const c = candles[hoverIdx];
      const hx = xOf(hoverIdx);
      const valAt = isCompareMode ? primaryPct[hoverIdx] : c.c;
      const hy = yOf(valAt);

      ctx.save();
      ctx.strokeStyle = mutedCol;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, padTop + totalPlotH);
      ctx.moveTo(padLeft, hy);
      ctx.lineTo(padLeft + plotW, hy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fillStyle = accentCol;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      const tagH = 17;
      const tagY = Math.max(padTop, Math.min(padTop + priceH - tagH, hy - tagH / 2));
      const isLightCanvas = document.documentElement.getAttribute('data-ui-theme') === 'light';
      ctx.fillStyle = isLightCanvas ? '#0369a1' : accentCol;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(padLeft + plotW + 2, tagY, padRight - 4, tagH, 3);
      } else {
        ctx.rect(padLeft + plotW + 2, tagY, padRight - 4, tagH);
      }
      ctx.fill();
      ctx.fillStyle = isLightCanvas ? '#ffffff' : '#020617';
      ctx.font = '800 9.5px var(--font-jetbrains-fallback), monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isCompareMode ? `${valAt >= 0 ? '+' : ''}${valAt.toFixed(1)}%` : formatPrice(valAt),
        padLeft + plotW + 5,
        tagY + tagH / 2
      );
      ctx.restore();
    } else if (candles.length > 0) {
      const lastVal = isCompareMode ? primaryPct[n - 1] : candles[n - 1].c;
      const ly = yOf(lastVal);
      ctx.save();
      ctx.strokeStyle = isPositive ? upCol : downCol;
      ctx.globalAlpha = 0.4;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(padLeft, ly);
      ctx.lineTo(padLeft + plotW, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.restore();
  }, [candles, alignedComparePct, isCompareMode, range, chartType, showSma, showEma, showBollinger, showRsi, showVolume, isPositive, hoverIdx, sma20, bbUpper, bbLower, ema12, rsi14]);

  const handlePointerAt = (clientX) => {
    const wrap = wrapRef.current;
    if (!wrap || !candles.length) return;
    const rect = wrap.getBoundingClientRect();
    const plotW = Math.max(40, rect.width - 8 - 56);
    const relX = clientX - rect.left - 8;
    const idx = Math.max(0, Math.min(candles.length - 1, Math.floor((relX / plotW) * candles.length)));
    setHoverIdx(idx);
    if (onHoverCandle) onHoverCandle(candles[idx]);
  };

  return (
    <div
      ref={wrapRef}
      style={{
        width: '100%',
        height: showRsi ? '254px' : '214px',
        position: 'relative',
        cursor: 'crosshair',
        touchAction: 'none',
        userSelect: 'none'
      }}
      onPointerMove={(e) => handlePointerAt(e.clientX)}
      onPointerDown={(e) => handlePointerAt(e.clientX)}
      onPointerLeave={() => {
        setHoverIdx(null);
        if (onHoverCandle) onHoverCandle(null);
      }}
    >
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
}

export default function MarketQuotesBox({
  onClose,
  currentUser = null,
  onRequireAuth = null,
  onFocusLocation = null,
  isMobile = false
}) {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Filter, Sort & Search states (global search bar always accessible in list mode)
  const [category, setCategory] = useState('All');
  const [sortBy, setSortBy] = useState('default'); // 'default' | 'symbol' | 'price' | 'change'
  const [sortDir, setSortDir] = useState('desc');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [customCompareInput, setCustomCompareInput] = useState('');

  // Custom Watchlist state (account-persisted when signed in)
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistBusy, setWatchlistBusy] = useState(false);

  // Interactive Chart Mode state
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [expandedChart, setExpandedChart] = useState(false);
  const [chartType, setChartType] = useState('candles'); // 'line' | 'candles'
  const [chartRange, setChartRange] = useState('1M');
  const [showSma, setShowSma] = useState(true);
  const [showEma, setShowEma] = useState(false);
  const [showBollinger, setShowBollinger] = useState(false);
  const [showRsi, setShowRsi] = useState(false);
  const [showVolume, setShowVolume] = useState(true);
  const [compareTicker, setCompareTicker] = useState('');
  const [compareData, setCompareData] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [hoveredCandle, setHoveredCandle] = useState(null);
  const [aiCaseCatalog, setAiCaseCatalog] = useState([]);

  // Viewport-clamped draggable positioning
  const [position, setPosition] = useState({ x: 16, y: 74 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const boxRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 768) {
      setPosition({ x: 10, y: 62 });
    } else {
      setPosition({ x: Math.max(24, Math.min(window.innerWidth - 400, 355)), y: 86 });
    }
  }, []);

  // Re-clamp inside viewport whenever width expands for Chart mode
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targetW = selectedQuote ? (expandedChart ? 560 : 470) : 346;
    setPosition((prev) => ({
      x: Math.max(8, Math.min(prev.x, window.innerWidth - Math.min(window.innerWidth - 16, targetW) - 8)),
      y: Math.max(54, Math.min(prev.y, window.innerHeight - 140))
    }));
  }, [selectedQuote, expandedChart]);

  // Load saved custom watchlist (localStorage for guests + Neon Postgres sync when signed in)
  useEffect(() => {
    let localList = [];
    try {
      const raw = localStorage.getItem(GUEST_WATCHLIST_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) localList = parsed;
    } catch {}

    if (!currentUser?.email) {
      setWatchlist(localList);
      return;
    }
    let alive = true;
    fetch('/api/markets/watchlist', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && Array.isArray(d?.watchlist)) {
          setWatchlist(d.watchlist.length > 0 ? d.watchlist : localList);
        }
      })
      .catch(() => {
        if (alive) setWatchlist(localList);
      });
    return () => {
      alive = false;
    };
  }, [currentUser?.email]);

  const watchlistSet = useMemo(
    () => new Set(watchlist.map((w) => String(w.ticker || '').toUpperCase())),
    [watchlist]
  );

  const fetchQuotes = useCallback(async (extraWatchlist = watchlist) => {
    setLoading(true);
    try {
      const extraTickers = (extraWatchlist || []).map((w) => w.ticker).filter(Boolean);
      const url = extraTickers.length
        ? `/api/markets?tickers=${encodeURIComponent(extraTickers.join(','))}`
        : '/api/markets';
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.quotes)) {
        setQuotes(data.quotes);
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error('Failed to fetch markets:', err);
    } finally {
      setLoading(false);
    }
  }, [watchlist]);

  useEffect(() => {
    fetchQuotes(watchlist);
    const interval = setInterval(() => fetchQuotes(watchlist), 60000);
    return () => clearInterval(interval);
  }, [watchlist, fetchQuotes]);

  // Debounced live global ticker search (runs when drawer open OR user types into inline search box)
  useEffect(() => {
    const qTrim = searchQuery.trim();
    if (!searchOpen && !qTrim) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/markets/search?q=${encodeURIComponent(qTrim)}`);
        const data = await res.json();
        if (!cancelled && Array.isArray(data.results)) {
          setSearchResults(data.results);
        }
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, qTrim ? 200 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchOpen, searchQuery]);

  // Fetch historical OHLCV series when a ticker or timeframe is active
  useEffect(() => {
    if (!selectedQuote?.ticker) return;
    let cancelled = false;
    setHistoryLoading(true);
    setHistoryError('');
    setHoveredCandle(null);
    fetch(`/api/markets/history?ticker=${encodeURIComponent(selectedQuote.ticker)}&range=${encodeURIComponent(chartRange)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data?.candles) && data.candles.length > 0) {
          setHistoryData(data);
        } else {
          setHistoryData(null);
          setHistoryError(data?.error || 'Historical chart data unavailable for this timeframe.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHistoryData(null);
          setHistoryError('Unable to reach market history feed right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedQuote?.ticker, chartRange]);

  // Fetch peer comparison history when Compare overlay is active
  useEffect(() => {
    if (!selectedQuote?.ticker || !compareTicker || compareTicker === selectedQuote.ticker) {
      setCompareData(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/markets/history?ticker=${encodeURIComponent(compareTicker)}&range=${encodeURIComponent(chartRange)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && Array.isArray(d?.candles) && d.candles.length > 1) {
          setCompareData(d);
        } else if (!cancelled) {
          setCompareData(null);
        }
      })
      .catch(() => {
        if (!cancelled) setCompareData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedQuote?.ticker, compareTicker, chartRange]);

  // Fetch & cache verified AI case law once for correlated equity catalysts
  useEffect(() => {
    if (!selectedQuote?.ticker || aiCaseCatalog.length > 0) return;
    let active = true;
    fetch('/api/ai-cases')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && Array.isArray(d?.cases)) setAiCaseCatalog(d.cases);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [selectedQuote?.ticker, aiCaseCatalog.length]);

  const correlatedCases = useMemo(() => {
    if (!selectedQuote?.ticker || !aiCaseCatalog.length) return [];
    const sym = String(selectedQuote.ticker || '').toUpperCase();
    const hints = TICKER_CASELAW_HINTS[sym] || [String(selectedQuote.name || '').split(' ')[0]].filter((w) => w.length >= 4);
    if (!hints.length) return [];
    const matches = aiCaseCatalog.filter((c) => {
      const hay = `${c.caseName || ''} ${c.holding || ''} ${c.practitionerTakeaway || ''} ${c.jurisdiction || ''}`.toLowerCase();
      return hints.some((h) => hay.includes(h.toLowerCase()));
    });
    return (matches.length ? matches : aiCaseCatalog.filter((c) => c.courtTier === 'Apex / Constitutional')).slice(0, 3);
  }, [selectedQuote?.ticker, selectedQuote?.name, aiCaseCatalog]);

  const quantStats = useMemo(() => {
    const candles = historyData?.candles;
    if (!Array.isArray(candles) || candles.length < 3) return null;
    const closes = candles.map((c) => Number(c.c)).filter((v) => Number.isFinite(v) && v > 0);
    if (closes.length < 3) return null;
    const last = closes[closes.length - 1];
    const first = closes[0];
    const periodRet = ((last - first) / first) * 100;

    const rets = [];
    for (let i = 1; i < closes.length; i++) {
      rets.push(Math.log(closes[i] / closes[i - 1]));
    }
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, rets.length - 1);
    const annVolPct = Math.sqrt(variance) * Math.sqrt(252) * 100;

    const w20 = closes.slice(-Math.min(20, closes.length));
    const sma20 = w20.reduce((a, b) => a + b, 0) / w20.length;

    let gains = 0;
    let losses = 0;
    const rWin = Math.min(14, closes.length - 1);
    for (let i = closes.length - rWin; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    const rs = losses === 0 ? 100 : gains / losses;
    const rsi = losses === 0 ? 100 : 100 - 100 / (1 + rs);

    let signalLabel = 'NEUTRAL';
    let signalColor = '#f59e0b';
    if (rsi >= 70) {
      signalLabel = `OVERBOUGHT · ${Math.round(rsi)}`;
      signalColor = '#f97316';
    } else if (rsi <= 30) {
      signalLabel = `OVERSOLD · ${Math.round(rsi)}`;
      signalColor = '#10b981';
    } else if (last >= sma20) {
      signalLabel = `BULLISH · RSI ${Math.round(rsi)}`;
      signalColor = '#10b981';
    } else {
      signalLabel = `PULLBACK · RSI ${Math.round(rsi)}`;
      signalColor = '#ef4444';
    }

    const high52 = Number(historyData?.fiftyTwoWeekHigh || 0);
    const drawdownPct = high52 > 0 ? ((last - high52) / high52) * 100 : null;

    return {
      periodRet,
      annVolPct,
      signalLabel,
      signalColor,
      drawdownPct
    };
  }, [historyData]);

  const sectorRotation = useMemo(() => {
    if (!quotes.length) return [];
    const buckets = [
      { label: 'AI Chips', targetCat: 'AI', tickers: ['NVDA', 'TSM', 'ASML', 'AMD', 'AVGO', 'INTC'] },
      { label: 'Hyperscalers', targetCat: 'AI', tickers: ['MSFT', 'GOOGL', 'META', 'AMZN', 'ORCL', 'AAPL'] },
      { label: 'Grid & Energy', targetCat: 'Energy', tickers: ['CEG', 'VST', 'CCJ', 'BZ=F', 'CL=F', 'NG=F'] },
      { label: 'Defense & Cyber', targetCat: 'Defense', tickers: ['LMT', 'RTX', 'PLTR', 'CRWD', 'PANW'] }
    ];
    return buckets
      .map((b) => {
        const matched = quotes.filter((q) => b.tickers.includes(String(q.ticker || '').toUpperCase()));
        if (!matched.length) return null;
        const avg = matched.reduce((acc, q) => acc + (Number(q.change) || 0), 0) / matched.length;
        return { ...b, avg };
      })
      .filter(Boolean);
  }, [quotes]);

  // Compute live Market Macro Regime from S&P 500, VIX, Gold & Brent quotes
  const marketRegime = useMemo(() => {
    if (!quotes.length) return null;
    const findQ = (t) => quotes.find((q) => String(q.ticker || '').toUpperCase() === t);
    const spx = findQ('^GSPC');
    const vix = findQ('^VIX');
    const gold = findQ('GC=F');
    const vixPrice = Number(vix?.price || 0);
    const spxChg = Number(spx?.change || 0);
    let label = 'BALANCED';
    let color = '#f59e0b';
    if (vixPrice >= 24 || spxChg <= -1.0) {
      label = 'DEFENSIVE / RISK-OFF';
      color = '#ef4444';
    } else if ((vixPrice > 0 && vixPrice <= 18.5 && spxChg >= 0) || spxChg >= 0.7) {
      label = 'RISK-ON';
      color = '#10b981';
    } else if (vixPrice > 18.5) {
      label = 'ELEVATED VOL';
      color = '#f59e0b';
    }
    return {
      label,
      color,
      vixPrice: vixPrice > 0 ? vixPrice.toFixed(1) : null,
      spxChg: spx ? `${spxChg >= 0 ? '+' : ''}${spxChg.toFixed(1)}%` : null,
      goldChg: gold ? `${Number(gold.change) >= 0 ? '+' : ''}${Number(gold.change).toFixed(1)}%` : null
    };
  }, [quotes]);

  const handleToggleWatchlist = async (item, e) => {
    if (e) e.stopPropagation();
    const ticker = String(item.ticker || '').toUpperCase();
    if (!ticker || watchlistBusy) return;
    const exists = watchlistSet.has(ticker);

    // Local persistence works immediately for guests and signed-in users
    if (!currentUser?.email) {
      setWatchlist((prev) => {
        const next = exists
          ? prev.filter((w) => String(w.ticker || '').toUpperCase() !== ticker)
          : [{ ticker, name: item.name || item.symbol || ticker, category: item.category || 'Custom' }, ...prev].slice(0, 25);
        try { localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(next)); } catch {}
        return next;
      });
      return;
    }

    setWatchlistBusy(true);
    try {
      const res = await fetch('/api/markets/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: exists ? 'remove' : 'add',
          ticker,
          name: item.name || item.symbol || ticker,
          category: item.category || 'Custom'
        })
      });
      if (res.status === 401) {
        if (onRequireAuth) onRequireAuth();
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.watchlist)) {
        setWatchlist(data.watchlist);
        try { localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(data.watchlist)); } catch {}
      }
    } catch (err) {
      console.error('Watchlist update failed:', err);
    } finally {
      setWatchlistBusy(false);
    }
  };

  // Dragging listeners (mouse + touch header)
  const handleMouseDown = (e) => {
    if (isMobile) return;
    if (e.target.closest('button') || e.target.closest('input')) return;
    setIsDragging(true);
    dragOffset.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e) => {
      const w = boxRef.current?.offsetWidth || 350;
      const nextX = Math.max(8, Math.min(window.innerWidth - w - 8, e.clientX - dragOffset.current.x));
      const nextY = Math.max(54, Math.min(window.innerHeight - 100, e.clientY - dragOffset.current.y));
      setPosition({ x: nextX, y: nextY });
    };
    const onUp = () => setIsDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDragging]);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'symbol' ? 'asc' : 'desc');
    }
  };

  const displayedQuotes = useMemo(() => {
    let list = [...quotes];
    if (category === 'Watchlist') {
      list = list.filter((q) => watchlistSet.has(String(q.ticker || '').toUpperCase()));
    } else if (category !== 'All') {
      list = list.filter((q) => q.category === category);
    }

    if (sortBy === 'symbol') {
      list.sort((a, b) => (sortDir === 'asc' ? a.symbol.localeCompare(b.symbol) : b.symbol.localeCompare(a.symbol)));
    } else if (sortBy === 'price') {
      list.sort((a, b) => (sortDir === 'asc' ? a.price - b.price : b.price - a.price));
    } else if (sortBy === 'change') {
      list.sort((a, b) => (sortDir === 'asc' ? a.change - b.change : b.change - a.change));
    }
    return list;
  }, [quotes, category, sortBy, sortDir, watchlistSet]);

  const panelWidth = selectedQuote
    ? (expandedChart ? 'min(96vw, 560px)' : 'min(95vw, 470px)')
    : 'min(94vw, 352px)';

  const activeCandle = hoveredCandle || (historyData?.candles?.[historyData.candles.length - 1] ?? null);
  const chartIsPos = (historyData?.changePct ?? selectedQuote?.change ?? 0) >= 0;

  return (
    <div
      ref={boxRef}
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: panelWidth,
        maxHeight: 'calc(100vh - 96px)',
        background: 'var(--sov-panel-bg)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid var(--sov-border)',
        borderRadius: '12px',
        boxShadow: 'var(--sov-shadow)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        color: 'var(--sov-text)',
        fontFamily: 'var(--font-jetbrains-fallback)',
        userSelect: isDragging ? 'none' : 'auto',
        transition: isDragging ? 'none' : 'width 0.2s ease'
      }}
    >
      {/* Header */}
      <div
        onMouseDown={handleMouseDown}
        style={{
          padding: '10px 13px',
          background: 'var(--sov-card-bg)',
          borderBottom: '1px solid var(--sov-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: isMobile ? 'default' : (isDragging ? 'grabbing' : 'grab'),
          gap: '6px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
          {selectedQuote ? (
            <button
              type="button"
              onClick={() => setSelectedQuote(null)}
              style={{
                background: 'var(--sov-panel-bg)',
                border: '1px solid var(--sov-border)',
                color: 'var(--sov-text)',
                borderRadius: '5px',
                padding: '3px 7px',
                fontSize: '10px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="Back to markets list"
            >
              <ArrowLeft size={12} /> Back
            </button>
          ) : (
            <DollarSign size={15} color="#10b981" />
          )}
          <span
            style={{
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.07em',
              color: 'var(--sov-text)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {selectedQuote ? `${selectedQuote.ticker}` : 'MARKETS'}
          </span>
          {!selectedQuote && lastUpdated && (
            <span style={{ fontSize: '9px', color: 'var(--sov-muted)' }}>
              {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
          <WidgetInfoTooltip
            title="Live Strategic Markets & Pro Charts"
            accent="#10b981"
            description="Tracks real-time prices across global stock indexes, AI chipmakers, defense contractors, energy commodities, and crypto — helping you see how world events move financial markets."
            bullets={[
              'Click any row to open an interactive historical chart with Line/Area or OHLC Candlesticks, volume, and moving averages.',
              'Use the search icon to look up any public stock, ETF, commodity, FX pair, or crypto ticker worldwide.',
              'Sign in to star and save your own custom Watchlist synced to your account.'
            ]}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          {selectedQuote && Array.isArray(historyData?.candles) && historyData.candles.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const rows = [
                  ['Timestamp', 'Open', 'High', 'Low', 'Close', 'Volume'],
                  ...historyData.candles.map((c) => [new Date(c.t).toISOString(), c.o, c.h, c.l, c.c, c.v || 0])
                ];
                const csv = rows.map((r) => r.join(',')).join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const u = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = u;
                a.download = `${selectedQuote.ticker.replace(/[^a-zA-Z0-9.-]/g, '_')}-${chartRange}-ohlcv.csv`;
                a.click();
                URL.revokeObjectURL(u);
              }}
              title="Download OHLCV series as CSV"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--sov-muted)',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <Download size={13} />
            </button>
          )}
          {!selectedQuote && (
            <button
              type="button"
              onClick={() => setSearchOpen((o) => !o)}
              title="Search & add global market tickers"
              style={{
                background: searchOpen ? 'var(--sov-accent-soft)' : 'transparent',
                border: searchOpen ? '1px solid var(--sov-accent)' : '1px solid transparent',
                color: searchOpen ? 'var(--sov-accent)' : 'var(--sov-muted)',
                borderRadius: '5px',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <Search size={13} />
            </button>
          )}
          {selectedQuote && !isMobile && (
            <button
              type="button"
              onClick={() => setExpandedChart((e) => !e)}
              title={expandedChart ? 'Compact chart width' : 'Expand chart width'}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--sov-muted)',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              {expandedChart ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (selectedQuote) {
                setChartRange((r) => r);
                fetchQuotes(watchlist);
              } else {
                fetchQuotes(watchlist);
              }
            }}
            title="Refresh live quotes"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--sov-muted)',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <RefreshCw size={13} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Markets"
            title="Close Markets"
            style={{
              background: 'var(--sov-card-bg)',
              border: '1px solid var(--sov-border)',
              color: 'var(--sov-text)',
              borderRadius: '6px',
              cursor: 'pointer',
              padding: '3px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* VIEW 1: PRO INTERACTIVE HISTORICAL CHART */}
      {selectedQuote ? (
        <div style={{ padding: '11px 13px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '9px' }}>
          {/* Asset Title & Live Price Strip */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {historyData?.name || selectedQuote.name || selectedQuote.symbol}
              </div>
              <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)', marginTop: '2px' }}>
                {selectedQuote.ticker}
                {historyData?.exchangeName ? ` · ${historyData.exchangeName}` : ''}
                {historyData?.currency ? ` · ${historyData.currency}` : ''}
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)' }}>
                  {formatPrice(historyData?.currentPrice ?? selectedQuote.price)}
                </div>
                <div style={{ fontSize: '10px', fontWeight: 800, color: chartIsPos ? '#10b981' : '#ef4444' }}>
                  {chartIsPos ? '+' : ''}{(historyData?.changePct ?? selectedQuote.change ?? 0).toFixed(2)}% ({chartRange})
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => handleToggleWatchlist(selectedQuote, e)}
                title={currentUser ? (watchlistSet.has(selectedQuote.ticker) ? 'Remove from saved Watchlist' : 'Save to Watchlist') : 'Sign in to save to Watchlist'}
                style={{
                  background: watchlistSet.has(selectedQuote.ticker) ? 'rgba(245, 158, 11, 0.16)' : 'var(--sov-card-bg)',
                  border: watchlistSet.has(selectedQuote.ticker) ? '1px solid #f59e0b' : '1px solid var(--sov-border)',
                  color: watchlistSet.has(selectedQuote.ticker) ? '#f59e0b' : 'var(--sov-muted)',
                  borderRadius: '6px',
                  padding: '5px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
              >
                <Star size={13} fill={watchlistSet.has(selectedQuote.ticker) ? '#f59e0b' : 'none'} />
              </button>
            </div>
          </div>

          {/* Chart Type + Technical Indicators + Peer Compare + Timescale Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '5px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setChartType('line')}
                  style={{
                    padding: '3px 6px',
                    borderRadius: '5px',
                    fontSize: '9px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: chartType === 'line' ? '1px solid var(--sov-accent)' : '1px solid var(--sov-border)',
                    background: chartType === 'line' ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
                    color: chartType === 'line' ? 'var(--sov-accent)' : 'var(--sov-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}
                >
                  <LineChart size={10} /> Line
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('candles')}
                  style={{
                    padding: '3px 6px',
                    borderRadius: '5px',
                    fontSize: '9px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: chartType === 'candles' ? '1px solid var(--sov-accent)' : '1px solid var(--sov-border)',
                    background: chartType === 'candles' ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
                    color: chartType === 'candles' ? 'var(--sov-accent)' : 'var(--sov-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}
                >
                  <CandlestickChart size={10} /> Candles
                </button>
                {[
                  { label: 'SMA', on: showSma, toggle: () => setShowSma((s) => !s), col: '#f59e0b', tip: '20-period Simple Moving Average' },
                  { label: 'EMA', on: showEma, toggle: () => setShowEma((s) => !s), col: '#22d3ee', tip: '12-period Exponential Moving Average' },
                  { label: 'BB', on: showBollinger, toggle: () => setShowBollinger((s) => !s), col: '#38bdf8', tip: 'Bollinger Bands (20, 2σ)' },
                  { label: 'RSI', on: showRsi, toggle: () => setShowRsi((s) => !s), col: '#c084fc', tip: 'RSI (14) Momentum Sub-Oscillator' },
                  { label: 'VOL', on: showVolume, toggle: () => setShowVolume((s) => !s), col: '#10b981', tip: 'Trading Volume Histogram' }
                ].map((ind) => (
                  <button
                    key={ind.label}
                    type="button"
                    onClick={ind.toggle}
                    title={ind.tip}
                    style={{
                      padding: '3px 5px',
                      borderRadius: '4px',
                      fontSize: '8.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: ind.on ? `1px solid ${ind.col}` : '1px solid var(--sov-border)',
                      background: ind.on ? `${ind.col}22` : 'var(--sov-card-bg)',
                      color: ind.on ? ind.col : 'var(--sov-muted)'
                    }}
                  >
                    {ind.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                {RANGES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setChartRange(r)}
                    style={{
                      padding: '3px 5px',
                      borderRadius: '4px',
                      fontSize: '8.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: chartRange === r ? '1px solid var(--sov-accent)' : '1px solid transparent',
                      background: chartRange === r ? 'var(--sov-accent-soft)' : 'transparent',
                      color: chartRange === r ? 'var(--sov-accent)' : 'var(--sov-muted)'
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Peer % Compare + Custom Symbol Input + 1-Click Locate Geo-Hub Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '9px', color: 'var(--sov-muted)', flexWrap: 'wrap' }}>
                <GitCompare size={11} color="#a855f7" />
                <span>Compare %:</span>
                <select
                  value={COMPARE_PEERS.some((p) => p.ticker === compareTicker) ? compareTicker : ''}
                  onChange={(e) => {
                    setCompareTicker(e.target.value);
                    setCustomCompareInput(e.target.value);
                  }}
                  style={{
                    background: 'var(--sov-card-bg)',
                    border: compareTicker ? '1px solid #a855f7' : '1px solid var(--sov-border)',
                    borderRadius: '5px',
                    color: compareTicker ? '#c084fc' : 'var(--sov-text)',
                    fontSize: '9px',
                    fontWeight: 700,
                    padding: '2px 5px',
                    fontFamily: 'inherit',
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="">Peer preset…</option>
                  {COMPARE_PEERS.filter((p) => p.ticker !== selectedQuote.ticker).map((p) => (
                    <option key={p.ticker} value={p.ticker}>
                      vs {p.label} ({p.ticker})
                    </option>
                  ))}
                </select>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = customCompareInput.trim().toUpperCase();
                    if (clean) setCompareTicker(clean);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                >
                  <input
                    type="text"
                    value={customCompareInput}
                    onChange={(e) => setCustomCompareInput(e.target.value)}
                    placeholder="or ticker…"
                    aria-label="Custom comparison ticker"
                    style={{
                      width: '68px',
                      background: 'var(--sov-card-bg)',
                      border: '1px solid var(--sov-border)',
                      borderRadius: '4px',
                      padding: '2px 5px',
                      fontSize: '8.5px',
                      color: 'var(--sov-text)',
                      fontFamily: 'inherit',
                      outline: 'none'
                    }}
                  />
                  {compareTicker && (
                    <button
                      type="button"
                      onClick={() => { setCompareTicker(''); setCustomCompareInput(''); }}
                      title="Clear comparison overlay"
                      style={{ background: 'transparent', border: 'none', color: 'var(--sov-muted)', cursor: 'pointer', fontSize: '11px', padding: '0 2px' }}
                    >
                      ×
                    </button>
                  )}
                </form>
                {compareData && historyData && (
                  <span style={{ fontWeight: 800, color: '#c084fc' }}>
                    {compareTicker}: Δ {((historyData.changePct || 0) - (compareData.changePct || 0)) >= 0 ? '+' : ''}
                    {((historyData.changePct || 0) - (compareData.changePct || 0)).toFixed(1)}%
                  </span>
                )}
              </div>

              {onFocusLocation && GEO_ANCHORS[String(selectedQuote.ticker || '').toUpperCase()] && (
                <button
                  type="button"
                  onClick={() => {
                    const hub = GEO_ANCHORS[String(selectedQuote.ticker || '').toUpperCase()];
                    onFocusLocation(hub.lat, hub.lon);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '3px 7px',
                    borderRadius: '5px',
                    border: '1px solid var(--sov-accent)',
                    background: 'var(--sov-accent-soft)',
                    color: 'var(--sov-accent)',
                    fontSize: '8.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit'
                  }}
                  title={`Fly 3D globe to ${GEO_ANCHORS[String(selectedQuote.ticker || '').toUpperCase()].label}`}
                >
                  <MapPin size={10} /> Locate Hub
                </button>
              )}
            </div>
          </div>

          {/* Live OHLCV Crosshair Readout */}
          {activeCandle && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '5px 8px',
                borderRadius: '6px',
                background: 'var(--sov-card-bg)',
                border: '1px solid var(--sov-border)',
                fontSize: '9.5px',
                color: 'var(--sov-muted)'
              }}
            >
              <span>O <strong style={{ color: 'var(--sov-text)' }}>{formatPrice(activeCandle.o)}</strong></span>
              <span>H <strong style={{ color: '#10b981' }}>{formatPrice(activeCandle.h)}</strong></span>
              <span>L <strong style={{ color: '#ef4444' }}>{formatPrice(activeCandle.l)}</strong></span>
              <span>C <strong style={{ color: 'var(--sov-text)' }}>{formatPrice(activeCandle.c)}</strong></span>
              {activeCandle.v > 0 && <span>V <strong style={{ color: 'var(--sov-text)' }}>{formatVol(activeCandle.v)}</strong></span>}
              <span style={{ marginLeft: 'auto', opacity: 0.85 }}>
                {new Date(activeCandle.t).toLocaleString([], chartRange === '1D' ? { hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric', year: '2-digit' })}
              </span>
            </div>
          )}

          {/* Canvas Container */}
          <div
            style={{
              background: 'var(--sov-card-bg)',
              border: '1px solid var(--sov-border)',
              borderRadius: '8px',
              padding: '6px 4px 4px 4px',
              minHeight: '220px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {historyLoading ? (
              <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>
                Loading {chartRange} OHLCV history for {selectedQuote.ticker}…
              </div>
            ) : historyError ? (
              <div style={{ fontSize: '10.5px', color: '#ef4444', textAlign: 'center', padding: '16px' }}>
                {historyError}
              </div>
            ) : (
              <MarketProChart
                candles={historyData?.candles || []}
                compareCandles={compareData?.candles || null}
                compareTicker={compareTicker}
                range={chartRange}
                chartType={chartType}
                showSma={showSma}
                showEma={showEma}
                showBollinger={showBollinger}
                showRsi={showRsi}
                showVolume={showVolume}
                isPositive={chartIsPos}
                onHoverCandle={setHoveredCandle}
              />
            )}
          </div>

          {/* Period Summary Metrics + 52-Week Range Slider Bar */}
          {historyData && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                <div style={{ padding: '6px 8px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                  <div style={{ fontSize: '8.5px', color: 'var(--sov-muted)', fontWeight: 700 }}>{chartRange} HIGH</div>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#10b981', marginTop: '2px' }}>{formatPrice(historyData.periodHigh)}</div>
                </div>
                <div style={{ padding: '6px 8px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                  <div style={{ fontSize: '8.5px', color: 'var(--sov-muted)', fontWeight: 700 }}>{chartRange} LOW</div>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#ef4444', marginTop: '2px' }}>{formatPrice(historyData.periodLow)}</div>
                </div>
                <div style={{ padding: '6px 8px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                  <div style={{ fontSize: '8.5px', color: 'var(--sov-muted)', fontWeight: 700 }}>
                    {historyData.regularMarketVolume ? '24H VOL' : 'BASE / PREV'}
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sov-text)', marginTop: '2px' }}>
                    {historyData.regularMarketVolume ? formatVol(historyData.regularMarketVolume) : formatPrice(historyData.previousClose)}
                  </div>
                </div>
              </div>

              {historyData.fiftyTwoWeekLow != null && historyData.fiftyTwoWeekHigh != null && historyData.fiftyTwoWeekHigh > historyData.fiftyTwoWeekLow && (
                <div style={{ padding: '7px 9px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '8.5px', color: 'var(--sov-muted)', fontWeight: 700, marginBottom: '5px' }}>
                    <span>52W LOW {formatPrice(historyData.fiftyTwoWeekLow)}</span>
                    <span style={{ color: 'var(--sov-accent)' }}>{historyData.marketState || 'LIVE RANGE'}</span>
                    <span>52W HIGH {formatPrice(historyData.fiftyTwoWeekHigh)}</span>
                  </div>
                  <div style={{ position: 'relative', height: '5px', borderRadius: '999px', background: 'rgba(148,163,184,0.22)' }}>
                    {(() => {
                      const pct = Math.max(
                        0,
                        Math.min(
                          100,
                          ((historyData.currentPrice - historyData.fiftyTwoWeekLow) /
                            (historyData.fiftyTwoWeekHigh - historyData.fiftyTwoWeekLow)) *
                            100
                        )
                      );
                      return (
                        <>
                          <div style={{ width: `${pct}%`, height: '100%', borderRadius: '999px', background: 'linear-gradient(90deg, #ef4444, #f59e0b, #10b981)' }} />
                          <div style={{ position: 'absolute', top: '-3px', left: `calc(${pct}% - 5px)`, width: '10px', height: '10px', borderRadius: '50%', background: '#ffffff', border: '2px solid var(--sov-accent)' }} />
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Quantitative Risk & Momentum Analytics Strip */}
              {quantStats && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '5px' }}>
                  <div style={{ padding: '5px 7px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                    <div style={{ fontSize: '8px', color: 'var(--sov-muted)', fontWeight: 700 }}>ANN. VOL</div>
                    <div style={{ fontSize: '10.5px', fontWeight: 800, color: 'var(--sov-text)', marginTop: '2px' }}>
                      {quantStats.annVolPct.toFixed(1)}%
                    </div>
                  </div>
                  <div style={{ padding: '5px 7px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                    <div style={{ fontSize: '8px', color: 'var(--sov-muted)', fontWeight: 700 }}>VS 52W HI</div>
                    <div style={{ fontSize: '10.5px', fontWeight: 800, color: quantStats.drawdownPct != null && quantStats.drawdownPct > -5 ? '#10b981' : '#f59e0b', marginTop: '2px' }}>
                      {quantStats.drawdownPct != null ? `${quantStats.drawdownPct >= 0 ? '+' : ''}${quantStats.drawdownPct.toFixed(1)}%` : '—'}
                    </div>
                  </div>
                  <div style={{ padding: '5px 7px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                    <div style={{ fontSize: '8px', color: 'var(--sov-muted)', fontWeight: 700 }}>{chartRange} RET</div>
                    <div style={{ fontSize: '10.5px', fontWeight: 800, color: quantStats.periodRet >= 0 ? '#10b981' : '#ef4444', marginTop: '2px' }}>
                      {quantStats.periodRet >= 0 ? '+' : ''}{quantStats.periodRet.toFixed(1)}%
                    </div>
                  </div>
                  <div style={{ padding: '5px 7px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                    <div style={{ fontSize: '8px', color: 'var(--sov-muted)', fontWeight: 700 }}>TECH SIGNAL</div>
                    <div style={{ fontSize: '9.5px', fontWeight: 800, color: quantStats.signalColor, marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {quantStats.signalLabel}
                    </div>
                  </div>
                </div>
              )}

              {/* Correlated AI Legal & Regulatory Catalysts */}
              {correlatedCases.length > 0 && (
                <div style={{ padding: '7px 9px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '8.5px', fontWeight: 800, color: 'var(--sov-amber, #f59e0b)', letterSpacing: '0.04em' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Scale size={11} /> AI LEGAL &amp; POLICY CATALYSTS ({selectedQuote.ticker})
                    </span>
                  </div>
                  {correlatedCases.map((cs) => (
                    <a
                      key={cs.id}
                      href={cs.sourceUrl || cs.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        padding: '4px 6px',
                        borderRadius: '5px',
                        border: '1px solid var(--sov-border)',
                        background: 'var(--sov-panel-bg)',
                        color: 'var(--sov-text)',
                        textDecoration: 'none',
                        fontSize: '9.5px'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {cs.caseName}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '8.5px', color: 'var(--sov-accent)', flexShrink: 0, fontWeight: 700 }}>
                        {String(cs.decisionDate || '').slice(0, 4)}
                        <ExternalLink size={9} />
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* VIEW 2: CLEAN SCANNABLE LIVE MARKETS LIST */
        <>
          {/* Always-Visible Global Ticker Search Bar + Live Exchange Results Drawer */}
          <div
            style={{
              padding: '7px 11px',
              borderBottom: '1px solid var(--sov-border)',
              background: 'var(--sov-card-bg)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Search size={11} style={{ position: 'absolute', left: '8px', color: 'var(--sov-muted)', pointerEvents: 'none' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!searchOpen) setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                placeholder="Search ANY ticker (AAPL, 005930.KS, VRT, EURUSD=X)..."
                aria-label="Search global market tickers"
                style={{
                  flex: 1,
                  background: 'var(--sov-panel-bg)',
                  border: '1px solid var(--sov-border)',
                  borderRadius: '6px',
                  padding: '5px 24px 5px 24px',
                  fontSize: '10px',
                  color: 'var(--sov-text)',
                  fontFamily: 'inherit',
                  outline: 'none'
                }}
              />
              {(searchQuery || searchOpen) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  title="Close search results"
                  style={{
                    position: 'absolute',
                    right: '6px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--sov-muted)',
                    cursor: 'pointer',
                    fontSize: '13px',
                    lineHeight: 1
                  }}
                >
                  ×
                </button>
              )}
            </div>

            {(searchOpen || searchQuery.trim().length > 0) && (
              <div style={{ maxHeight: '164px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {searching ? (
                  <div style={{ fontSize: '10px', color: 'var(--sov-muted)', padding: '5px 2px' }}>Searching global exchanges…</div>
                ) : searchResults.length === 0 ? (
                  <div style={{ fontSize: '10px', color: 'var(--sov-muted)', padding: '5px 2px' }}>Type a ticker symbol or company name to look up live quotes.</div>
                ) : (
                  searchResults.map((item) => {
                    const saved = watchlistSet.has(item.ticker);
                    return (
                      <div
                        key={item.ticker}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px',
                          padding: '5px 7px',
                          borderRadius: '6px',
                          background: 'var(--sov-panel-bg)',
                          border: '1px solid var(--sov-border)',
                          fontSize: '10px'
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedQuote({
                              ticker: item.ticker,
                              symbol: item.isDirectLookup ? item.ticker : item.name,
                              name: item.isDirectLookup ? item.ticker : item.name,
                              category: item.category || 'Custom',
                              price: null,
                              change: 0
                            });
                            setSearchOpen(false);
                          }}
                          style={{
                            flex: 1,
                            background: 'transparent',
                            border: 'none',
                            textAlign: 'left',
                            cursor: 'pointer',
                            color: 'var(--sov-text)',
                            fontFamily: 'inherit',
                            minWidth: 0,
                            padding: 0
                          }}
                        >
                          <div style={{ fontWeight: 800, color: 'var(--sov-accent)' }}>
                            {item.ticker} <span style={{ fontWeight: 500, color: 'var(--sov-muted)', fontSize: '8.5px' }}>{item.exchange}</span>
                          </div>
                          <div style={{ fontSize: '9.5px', color: 'var(--sov-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.name}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleToggleWatchlist(item, e)}
                          title={saved ? 'Remove from Watchlist' : 'Pin to Watchlist'}
                          style={{
                            padding: '4px 7px',
                            borderRadius: '5px',
                            border: saved ? '1px solid #ef4444' : '1px solid var(--sov-accent)',
                            background: saved ? 'rgba(239, 68, 68, 0.12)' : 'var(--sov-accent-soft)',
                            color: saved ? '#ef4444' : 'var(--sov-accent)',
                            fontSize: '9px',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            flexShrink: 0
                          }}
                        >
                          {saved ? <Trash2 size={10} /> : <Plus size={10} />}
                          {saved ? 'Remove' : 'Pin'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Compact Live Geopolitical Macro Regime Strip */}
          {marketRegime && !searchOpen && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
                padding: '5px 12px',
                borderBottom: '1px solid var(--sov-border)',
                background: 'var(--sov-card-bg)',
                fontSize: '8.8px'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 800, color: marketRegime.color }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: marketRegime.color }} />
                {marketRegime.label}
              </span>
              <span style={{ color: 'var(--sov-muted)', fontWeight: 700 }}>
                {marketRegime.vixPrice ? `VIX ${marketRegime.vixPrice}` : ''}
                {marketRegime.spxChg ? ` · S&P ${marketRegime.spxChg}` : ''}
                {marketRegime.goldChg ? ` · Au ${marketRegime.goldChg}` : ''}
              </span>
            </div>
          )}

          {/* AI Sector Rotation Pulse Strip */}
          {sectorRotation.length > 0 && !searchOpen && (
            <div
              className="sov-hide-scroll"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 11px',
                borderBottom: '1px solid var(--sov-border)',
                background: 'var(--sov-panel-bg)',
                overflowX: 'auto'
              }}
            >
              {sectorRotation.map((s) => {
                const up = s.avg >= 0;
                return (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => setCategory(s.targetCat)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      border: '1px solid var(--sov-border)',
                      background: 'var(--sov-card-bg)',
                      fontSize: '8.5px',
                      fontWeight: 700,
                      color: 'var(--sov-text)',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <span>{s.label}</span>
                    <span style={{ color: up ? '#10b981' : '#ef4444' }}>
                      {up ? '+' : ''}{s.avg.toFixed(2)}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact Category Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '7px 11px',
              borderBottom: '1px solid var(--sov-border)',
              overflowX: 'auto',
              scrollbarWidth: 'none'
            }}
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  style={{
                    padding: '3px 7px',
                    borderRadius: '5px',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    border: active ? '1px solid var(--sov-accent)' : '1px solid var(--sov-border)',
                    background: active ? 'var(--sov-accent-soft)' : 'transparent',
                    color: active ? 'var(--sov-accent)' : 'var(--sov-muted)',
                    fontFamily: 'inherit'
                  }}
                >
                  {cat === 'Watchlist' ? `★ Watchlist${watchlist.length ? ` (${watchlist.length})` : ''}` : cat}
                </button>
              );
            })}
          </div>

          {/* Sortable Column Headers */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 78px 62px',
              padding: '7px 14px',
              fontSize: '9.5px',
              fontWeight: 700,
              color: 'var(--sov-muted)',
              letterSpacing: '0.06em',
              borderBottom: '1px solid var(--sov-border)'
            }}
          >
            <button
              type="button"
              onClick={() => toggleSort('symbol')}
              style={{ background: 'transparent', border: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer', padding: 0 }}
            >
              SYMBOL {sortBy === 'symbol' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
            </button>
            <button
              type="button"
              onClick={() => toggleSort('price')}
              style={{ background: 'transparent', border: 'none', color: 'inherit', font: 'inherit', textAlign: 'right', cursor: 'pointer', padding: 0 }}
            >
              PRICE {sortBy === 'price' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
            </button>
            <button
              type="button"
              onClick={() => toggleSort('change')}
              style={{ background: 'transparent', border: 'none', color: 'inherit', font: 'inherit', textAlign: 'right', cursor: 'pointer', padding: 0 }}
            >
              CHG {sortBy === 'change' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
            </button>
          </div>

          {/* Watchlist Empty State (works for both guests & signed-in accounts) */}
          {category === 'Watchlist' && displayedQuotes.length === 0 ? (
            <div style={{ padding: '20px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <Star size={18} color="#f59e0b" />
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--sov-text)' }}>Your Watchlist is Empty</div>
              <div style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'system-ui, sans-serif' }}>
                Click the star icon on any market row or search for any global ticker to pin it here.
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--sov-accent)',
                  background: 'var(--sov-accent-soft)',
                  color: 'var(--sov-accent)',
                  fontSize: '10px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontFamily: 'inherit'
                }}
              >
                + Search & Add Tickers
              </button>
            </div>
          ) : (
            /* Clean Scrollable Market Rows */
            <div style={{ overflowY: 'auto', padding: '4px 6px 8px 6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {loading && quotes.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', fontSize: '11px', color: 'var(--sov-muted)' }}>
                  Connecting to live markets…
                </div>
              ) : (
                displayedQuotes.map((q) => {
                  const isPos = q.change >= 0;
                  const isStarred = watchlistSet.has(String(q.ticker || '').toUpperCase());
                  return (
                    <div
                      key={q.ticker || q.symbol}
                      onClick={() => setSelectedQuote(q)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedQuote(q); }}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 78px 62px',
                        alignItems: 'center',
                        padding: '7px 8px',
                        borderRadius: '7px',
                        cursor: 'pointer',
                        transition: 'background 0.14s ease',
                        fontSize: '11px'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--sov-card-bg)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                      title={`Click to open ${q.ticker} interactive candlestick & line chart`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                        {isPos ? <TrendingUp size={12} color="#10b981" style={{ flexShrink: 0 }} /> : <TrendingDown size={12} color="#ef4444" style={{ flexShrink: 0 }} />}
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--sov-text)', fontWeight: 600 }}>
                          {q.symbol}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleToggleWatchlist(q, e)}
                          title={isStarred ? 'Remove from Watchlist' : 'Pin to Watchlist'}
                          style={{
                            marginLeft: 'auto',
                            background: 'transparent',
                            border: 'none',
                            padding: '2px',
                            cursor: 'pointer',
                            color: isStarred ? '#f59e0b' : 'var(--sov-muted)',
                            opacity: isStarred ? 1 : 0.45,
                            display: 'inline-flex',
                            flexShrink: 0
                          }}
                        >
                          <Star size={11} fill={isStarred ? '#f59e0b' : 'none'} />
                        </button>
                      </div>
                      <div style={{ textAlign: 'right', fontWeight: 800, color: 'var(--sov-text)' }}>
                        {formatPrice(q.price)}
                      </div>
                      <div style={{ textAlign: 'right', fontWeight: 800, color: isPos ? '#10b981' : '#ef4444' }}>
                        {isPos ? '+' : ''}{Number(q.change || 0).toFixed(1)}%
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Subtle Bottom Hint Bar */}
          <div
            style={{
              padding: '6px 12px',
              borderTop: '1px solid var(--sov-border)',
              background: 'var(--sov-card-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '9px',
              color: 'var(--sov-muted)'
            }}
          >
            <span>{displayedQuotes.length} assets · OHLCV candles &amp; technicals</span>
            <button
              type="button"
              onClick={() => setSearchOpen((o) => !o)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--sov-accent)',
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '9px',
                padding: 0
              }}
            >
              + Global Ticker Search
            </button>
          </div>
        </>
      )}
    </div>
  );
}
