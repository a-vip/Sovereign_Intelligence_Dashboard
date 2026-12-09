'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Table2,
  Folder,
  FolderPlus,
  Download,
  MapPin,
  ExternalLink,
  Trash2,
  StickyNote,
  CheckSquare,
  Square,
  Lock,
  Check,
  X,
  ArrowUpDown
} from 'lucide-react';

const DEFAULT_FOLDERS = ['Unsorted', 'Policy & Law', 'Priority Watch', 'Client Brief', 'Compute & Chips'];

function csvEscape(v) {
  const s = String(v ?? '').replace(/\r?\n/g, ' ');
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function sevColor(sev) {
  const n = Number(sev) || 2;
  if (n >= 5) return '#f43f5e';
  if (n === 4) return '#fb923c';
  if (n === 3) return '#facc15';
  if (n === 2) return '#38bdf8';
  return '#94a3b8';
}

export default function SavedArchivePanel({
  bookmarks = [],
  loadingBookmarks = false,
  currentUser = null,
  entitlements = null,
  savedViewMode = 'cards',
  savedSortBy = 'saved_desc',
  onPersistPreference,
  onReloadBookmarks,
  onRemoveBookmark,
  onCloseModal,
  onOpenAuth
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [minSev, setMinSev] = useState(1);
  const [viewMode, setViewMode] = useState(savedViewMode || 'cards');
  const [sortBy, setSortBy] = useState(savedSortBy || 'saved_desc');
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editFolder, setEditFolder] = useState('Unsorted');
  const [editTags, setEditTags] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [bulkFolder, setBulkFolder] = useState('Priority Watch');
  const [customFolderInput, setCustomFolderInput] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const maxBookmarks = entitlements?.maxBookmarks ?? 25;
  const foldersUnlocked = Boolean(entitlements?.bookmarkFoldersEnabled);
  const exportsUnlocked = Boolean(entitlements?.manualExports);
  const usagePct = maxBookmarks > 0 ? Math.min(100, Math.round((bookmarks.length / maxBookmarks) * 100)) : 5;
  const nearCap = maxBookmarks > 0 && usagePct >= 80;

  const folders = useMemo(() => {
    const set = new Set(DEFAULT_FOLDERS);
    bookmarks.forEach((b) => {
      if (b.folder) set.add(b.folder);
    });
    return Array.from(set);
  }, [bookmarks]);

  const categories = useMemo(() => {
    const set = new Set();
    bookmarks.forEach((b) => {
      if (b.category) set.add(b.category);
    });
    return ['ALL', ...Array.from(set)];
  }, [bookmarks]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookmarks.filter((bm) => {
      const folder = bm.folder || 'Unsorted';
      if (selectedFolder !== 'ALL' && folder !== selectedFolder) return false;
      if (selectedCategory !== 'ALL' && (bm.category || 'Political') !== selectedCategory) return false;
      if ((Number(bm.severity) || 2) < minSev) return false;
      if (q) {
        const hay = `${bm.title || ''} ${bm.location || ''} ${bm.source || ''} ${bm.summary || ''} ${folder} ${(bm.tags || []).join(' ')} ${bm.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'sev_desc') return (Number(b.severity) || 0) - (Number(a.severity) || 0);
      if (sortBy === 'date_desc') return new Date(b.timestamp || b.savedAt || 0) - new Date(a.timestamp || a.savedAt || 0);
      if (sortBy === 'date_asc') return new Date(a.timestamp || a.savedAt || 0) - new Date(b.timestamp || b.savedAt || 0);
      if (sortBy === 'region_asc') return String(a.location || '').localeCompare(String(b.location || ''));
      return new Date(b.savedAt || 0) - new Date(a.savedAt || 0);
    });
    return list;
  }, [bookmarks, searchQuery, selectedFolder, selectedCategory, minSev, sortBy]);

  const changeViewMode = (mode) => {
    setViewMode(mode);
    onPersistPreference?.('savedViewMode', mode);
  };

  const changeSortBy = (nextSort) => {
    setSortBy(nextSort);
    onPersistPreference?.('savedSortBy', nextSort);
  };

  const toggleSelect = (bmId) => {
    setSelectedIds((prev) => (prev.includes(bmId) ? prev.filter((x) => x !== bmId) : [...prev, bmId]));
  };

  const toggleSelectAll = () => {
    const visibleIds = filtered.map((b) => String(b.eventId || b.id).replace(/^event-/, ''));
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : visibleIds);
  };

  const openEditor = (bm) => {
    const bmId = String(bm.eventId || bm.id).replace(/^event-/, '');
    if (editingId === bmId) {
      setEditingId(null);
      return;
    }
    setEditingId(bmId);
    setEditFolder(bm.folder || 'Unsorted');
    setEditTags((bm.tags || []).join(', '));
    setEditNotes(bm.notes || '');
    setFeedbackMsg(null);
  };

  const saveEdits = async (bmId) => {
    if (!currentUser?.email) {
      setFeedbackMsg({ type: 'error', text: 'Sign in to sync folders, tags, and analyst notes across devices.' });
      return;
    }
    setBusy(true);
    setFeedbackMsg(null);
    try {
      const targetFolder = customFolderInput.trim() || editFolder || 'Unsorted';
      const tags = editTags
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
      const res = await fetch('/api/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: bmId, folder: targetFolder, tags, notes: editNotes })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Could not update bookmark.');
      setCustomFolderInput('');
      setEditingId(null);
      setFeedbackMsg({ type: 'success', text: `Saved to "${targetFolder}".` });
      await onReloadBookmarks?.();
    } catch (e) {
      setFeedbackMsg({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkMove = async () => {
    if (selectedIds.length === 0 || !currentUser?.email) return;
    setBusy(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'bulk_move', eventIds: selectedIds, folder: bulkFolder })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Move failed.');
      setSelectedIds([]);
      setFeedbackMsg({ type: 'success', text: `Moved ${json.updated || selectedIds.length} signal(s) into "${bulkFolder}".` });
      await onReloadBookmarks?.();
    } catch (e) {
      setFeedbackMsg({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      if (currentUser?.email) {
        await fetch('/api/bookmarks', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'bulk_delete', eventIds: selectedIds })
        });
      } else {
        for (const id of selectedIds) await onRemoveBookmark?.(id);
      }
      setSelectedIds([]);
      setFeedbackMsg({ type: 'success', text: 'Removed selected bookmarks.' });
      await onReloadBookmarks?.();
    } finally {
      setBusy(false);
    }
  };

  const handleExport = (fmt) => {
    if (!exportsUnlocked) {
      setFeedbackMsg({
        type: 'upgrade',
        text: 'Manual CSV, JSON & Markdown archive exports unlock on Pro Analyst ($29/mo, or $23/mo billed annually).'
      });
      return;
    }
    const targetList =
      selectedIds.length > 0
        ? filtered.filter((b) => selectedIds.includes(String(b.eventId || b.id).replace(/^event-/, '')))
        : filtered;

    if (!targetList.length) return;

    let content = '';
    let mime = 'text/plain;charset=utf-8';
    let ext = fmt;

    if (fmt === 'json') {
      content = JSON.stringify(targetList, null, 2);
      mime = 'application/json;charset=utf-8';
    } else if (fmt === 'csv') {
      const cols = ['eventId', 'title', 'severity', 'category', 'location', 'folder', 'tags', 'notes', 'source', 'timestamp', 'url'];
      content = [
        cols.join(','),
        ...targetList.map((b) =>
          cols
            .map((c) => csvEscape(c === 'tags' ? (b.tags || []).join('; ') : b[c]))
            .join(',')
        )
      ].join('\n');
      mime = 'text/csv;charset=utf-8';
    } else {
      ext = 'md';
      content = [
        `# Sovereign Saved Intelligence Archive (${targetList.length} signals)`,
        `Exported: ${new Date().toISOString()}`,
        '',
        ...targetList.map(
          (b) =>
            `- **[S${b.severity || 2} · ${b.category || 'Policy'} · ${b.folder || 'Unsorted'}]** ${b.title} (${b.location || 'Global'})${b.notes ? `\n  > Note: ${b.notes}` : ''}${b.url ? ` — [Source](${b.url})` : ''}`
        )
      ].join('\n');
      mime = 'text/markdown;charset=utf-8';
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sovereign-saved-archive-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Header + Compact Storage Capacity Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid var(--sov-border)', paddingBottom: '10px' }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--sov-text)', textTransform: 'uppercase', margin: '0 0 2px 0', letterSpacing: '0.04em' }}>
            Saved Archive ({bookmarks.length})
          </h3>
          <p style={{ fontSize: '10.5px', color: 'var(--sov-muted)', margin: 0 }}>
            {currentUser?.email ? `Cloud-synced · ${currentUser.email}` : 'Stored locally — sign in to sync'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '5px 9px', borderRadius: '999px', background: 'var(--sov-card-bg)', border: `1px solid ${nearCap ? 'rgba(245,158,11,0.45)' : 'var(--sov-border)'}` }}>
            <span style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>
              CAPACITY
            </span>
            <div style={{ width: '48px', height: '4px', borderRadius: '999px', background: 'rgba(148,163,184,0.22)', overflow: 'hidden' }}>
              <div style={{ width: `${usagePct}%`, height: '100%', background: nearCap ? '#f59e0b' : 'var(--sov-accent)' }} />
            </div>
            <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: nearCap ? 'var(--sov-amber)' : 'var(--sov-accent)', fontWeight: 800 }}>
              {bookmarks.length}/{maxBookmarks >= 50000 ? '∞' : maxBookmarks}
            </span>
          </div>

          {!currentUser && onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              style={{ padding: '6px 10px', borderRadius: '999px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Clean Search + View Switcher Row */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--sov-muted)', pointerEvents: 'none' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved titles, locations, tags, notes..."
            style={{
              width: '100%',
              padding: '8px 28px 8px 30px',
              borderRadius: '9px',
              border: '1px solid var(--sov-border)',
              background: 'var(--sov-card-bg)',
              color: 'var(--sov-text)',
              fontSize: '12px',
              outline: 'none'
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear archive search"
              style={{
                position: 'absolute',
                right: '7px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent',
                border: 'none',
                color: 'var(--sov-muted)',
                cursor: 'pointer',
                display: 'inline-flex',
                padding: '2px'
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Display Style Segmented Switcher */}
        <div style={{ display: 'inline-flex', borderRadius: '9px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', padding: '3px', gap: '2px', flexShrink: 0 }}>
          {[
            { id: 'cards', icon: LayoutGrid, title: 'Intelligence Cards' },
            { id: 'compact', icon: List, title: 'Compact List' },
            { id: 'table', icon: Table2, title: 'Table View' }
          ].map((m) => {
            const Icon = m.icon;
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                title={m.title}
                onClick={() => changeViewMode(m.id)}
                className="archive-view-btn"
                style={{
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: 'none',
                  background: active ? 'var(--sov-accent-soft)' : 'transparent',
                  color: active ? 'var(--sov-accent)' : 'var(--sov-muted)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '10.5px',
                  fontWeight: 700
                }}
              >
                <Icon size={13} />
                <span className="archive-view-label" style={{ textTransform: 'capitalize' }}>{m.id}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Organized Filter & Export Dock Below Search */}
      <div
        className="archive-filter-dock"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 10px',
          borderRadius: '10px',
          background: 'var(--sov-card-bg)',
          border: '1px solid var(--sov-border)'
        }}
      >
        <div className="archive-select-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px', flex: '1 1 320px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '0 8px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', minWidth: 0 }}>
            <ArrowUpDown size={11} style={{ color: 'var(--sov-muted)', flexShrink: 0 }} />
            <select
              value={sortBy}
              onChange={(e) => changeSortBy(e.target.value)}
              aria-label="Sort saved bookmarks"
              style={{ width: '100%', padding: '6px 0', border: 'none', background: 'transparent', color: 'var(--sov-text)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', outline: 'none' }}
            >
              <option value="saved_desc">Newest Saved</option>
              <option value="date_desc">Signal Date (New)</option>
              <option value="date_asc">Signal Date (Old)</option>
              <option value="sev_desc">Severity (S5–S1)</option>
              <option value="region_asc">Region (A–Z)</option>
            </select>
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter by category"
            style={{ width: '100%', padding: '6px 8px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', outline: 'none' }}
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c === 'ALL' ? 'All Pillars' : c}</option>
            ))}
          </select>

          <select
            value={minSev}
            onChange={(e) => setMinSev(Number(e.target.value))}
            aria-label="Filter by severity"
            style={{ width: '100%', padding: '6px 8px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', outline: 'none' }}
          >
            <option value={1}>All Severity</option>
            <option value={3}>S3+ High</option>
            <option value={4}>S4+ Critical</option>
          </select>
        </div>

        {/* Clean Export Pill Cluster */}
        <div className="archive-export-row" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <span style={{ fontSize: '9.5px', fontWeight: 700, color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', marginRight: '2px' }}>
            EXPORT:
          </span>
          {['csv', 'json', 'md'].map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => handleExport(fmt)}
              title={exportsUnlocked ? `Export ${selectedIds.length ? 'selected' : 'filtered'} as ${fmt.toUpperCase()}` : 'Requires Pro Analyst ($29/mo)'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 8px',
                borderRadius: '6px',
                border: `1px solid ${exportsUnlocked ? 'rgba(16,185,129,0.4)' : 'var(--sov-border)'}`,
                background: exportsUnlocked ? 'rgba(16,185,129,0.1)' : 'var(--sov-panel-bg)',
                color: exportsUnlocked ? 'var(--sov-emerald)' : 'var(--sov-muted)',
                fontSize: '10px',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {exportsUnlocked ? <Download size={10} /> : <Lock size={9} />}
              <span>{fmt.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Single-Row Horizontal Scrollable Folder Rail */}
      <div className="sov-hide-scroll" style={{ display: 'flex', flexWrap: 'nowrap', gap: '6px', alignItems: 'center', overflowX: 'auto', paddingBottom: '2px' }}>
        <button
          type="button"
          onClick={() => setSelectedFolder('ALL')}
          style={{
            padding: '5px 10px',
            borderRadius: '999px',
            border: `1px solid ${selectedFolder === 'ALL' ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
            background: selectedFolder === 'ALL' ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
            color: selectedFolder === 'ALL' ? 'var(--sov-accent)' : 'var(--sov-muted)',
            fontSize: '10.5px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            cursor: 'pointer'
          }}
        >
          All ({bookmarks.length})
        </button>
        {folders.map((f) => {
          const count = bookmarks.filter((b) => (b.folder || 'Unsorted') === f).length;
          if (count === 0 && f !== 'Unsorted' && selectedFolder !== f) return null;
          const active = selectedFolder === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setSelectedFolder(f)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '999px',
                border: `1px solid ${active ? 'var(--sov-emerald)' : 'var(--sov-border)'}`,
                background: active ? 'rgba(16,185,129,0.14)' : 'var(--sov-card-bg)',
                color: active ? 'var(--sov-emerald)' : 'var(--sov-muted)',
                fontSize: '10.5px',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                flexShrink: 0,
                cursor: 'pointer'
              }}
            >
              <Folder size={10} />
              <span>{f} ({count})</span>
            </button>
          );
        })}
      </div>

      {/* Feedback / Contextual PLG Upgrade Prompt */}
      {feedbackMsg && (
        <div
          style={{
            padding: '9px 12px',
            borderRadius: '8px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            fontSize: '11.5px',
            background: feedbackMsg.type === 'success' ? 'rgba(16,185,129,0.12)' : feedbackMsg.type === 'upgrade' ? 'rgba(0,240,255,0.08)' : 'rgba(239,68,68,0.12)',
            border: `1px solid ${feedbackMsg.type === 'success' ? 'rgba(16,185,129,0.4)' : feedbackMsg.type === 'upgrade' ? 'rgba(0,240,255,0.35)' : 'rgba(239,68,68,0.4)'}`,
            color: feedbackMsg.type === 'success' ? '#6ee7b7' : feedbackMsg.type === 'upgrade' ? 'var(--sov-text)' : '#fda4af'
          }}
        >
          <span>{feedbackMsg.text}</span>
          {feedbackMsg.type === 'upgrade' && (
            <a
              href="https://sovdash.com/pricing.html#pro"
              target="_blank"
              rel="noopener noreferrer"
              style={{ padding: '4px 10px', borderRadius: '6px', background: 'var(--sov-accent)', color: '#020617', fontWeight: 800, fontSize: '10.5px', textDecoration: 'none' }}
            >
              Unlock Pro Solo ($23/mo yr) ↗
            </a>
          )}
        </div>
      )}

      {/* Multi-Select Bulk Action Bar */}
      {filtered.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', padding: '6px 10px', borderRadius: '7px', background: 'rgba(148,163,184,0.06)', border: '1px solid var(--sov-border)', fontSize: '11px' }}>
          <button
            type="button"
            onClick={toggleSelectAll}
            style={{ background: 'transparent', border: 'none', color: 'var(--sov-text)', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}
          >
            {selectedIds.length > 0 && selectedIds.length === filtered.length ? <CheckSquare size={13} style={{ color: 'var(--sov-accent)' }} /> : <Square size={13} style={{ color: 'var(--sov-muted)' }} />}
            <span>{selectedIds.length > 0 ? `${selectedIds.length} selected` : `Select all (${filtered.length} shown)`}</span>
          </button>

          {selectedIds.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <select
                value={bulkFolder}
                onChange={(e) => setBulkFolder(e.target.value)}
                disabled={!foldersUnlocked}
                style={{ padding: '4px 7px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '10.5px' }}
              >
                {folders.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={handleBulkMove}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '5px', border: '1px solid rgba(0,240,255,0.4)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                <FolderPlus size={11} /> Move
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleBulkDelete}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.12)', color: '#fda4af', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                <Trash2 size={11} /> Delete ({selectedIds.length})
              </button>
            </div>
          )}
        </div>
      )}

      {/* Content Display Modes */}
      {loadingBookmarks ? (
        <div style={{ fontSize: '12px', color: 'var(--sov-muted)', padding: '24px 0', textAlign: 'center' }}>Loading saved archive...</div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '26px', borderRadius: '10px', border: '1px dashed var(--sov-border)', textAlign: 'center', fontSize: '12px', color: 'var(--sov-muted)' }}>
          {bookmarks.length === 0
            ? 'No signals bookmarked yet. Click the Bookmark icon on any map pin, sidebar card, or signal panel to save it here.'
            : 'No saved signals match your current search or filter criteria.'}
        </div>
      ) : viewMode === 'table' ? (
        <div style={{ overflowX: 'auto', borderRadius: '9px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--sov-border)', color: 'var(--sov-muted)', fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                <th style={{ padding: '9px 10px', width: '28px' }} />
                <th style={{ padding: '9px 8px' }}>SEV</th>
                <th style={{ padding: '9px 8px' }}>SIGNAL TITLE</th>
                <th style={{ padding: '9px 8px' }}>FOLDER</th>
                <th style={{ padding: '9px 8px' }}>REGION</th>
                <th style={{ padding: '9px 8px' }}>SAVED</th>
                <th style={{ padding: '9px 10px', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((bm) => {
                const bmId = String(bm.eventId || bm.id || '').replace(/^event-/, '');
                const checked = selectedIds.includes(bmId);
                return (
                  <tr key={bmId} style={{ borderBottom: '1px solid var(--sov-border)' }}>
                    <td style={{ padding: '8px 10px' }}>
                      <input type="checkbox" checked={checked} onChange={() => toggleSelect(bmId)} />
                    </td>
                    <td style={{ padding: '8px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800, color: sevColor(bm.severity) }}>
                      S{bm.severity || 2}
                    </td>
                    <td style={{ padding: '8px', fontWeight: 600, color: 'var(--sov-text)', maxWidth: '280px' }}>
                      <div>{bm.title}</div>
                      {bm.notes && <div style={{ fontSize: '10.5px', color: 'var(--sov-amber)', marginTop: '2px', fontWeight: 600 }}>Note: {bm.notes}</div>}
                    </td>
                    <td style={{ padding: '8px', color: '#34d399', fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                      {bm.folder || 'Unsorted'}
                    </td>
                    <td style={{ padding: '8px', color: 'var(--sov-muted)' }}>{bm.location || 'Global'}</td>
                    <td style={{ padding: '8px', color: 'var(--sov-muted)', whiteSpace: 'nowrap', fontSize: '10.5px' }}>
                      {bm.savedAt ? new Date(bm.savedAt).toLocaleDateString() : ''}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '5px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            window.dispatchEvent(new CustomEvent('sovereign_focus_bookmark', { detail: bm }));
                            onCloseModal?.();
                          }}
                          style={{ padding: '4px 7px', borderRadius: '5px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Map
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditor(bm)}
                          style={{ padding: '4px 7px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-text)', fontSize: '10px', cursor: 'pointer' }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark?.(bmId)}
                          style={{ padding: '4px 6px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.1)', color: '#ef4444', cursor: 'pointer' }}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: viewMode === 'compact' ? '6px' : '9px' }}>
          {filtered.map((bm) => {
            const bmId = String(bm.eventId || bm.id || '').replace(/^event-/, '');
            const checked = selectedIds.includes(bmId);
            const isEditing = editingId === bmId;

            if (viewMode === 'compact') {
              return (
                <div key={bmId} style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '8px 11px', borderRadius: '7px', background: 'var(--sov-card-bg)', border: `1px solid ${checked ? 'var(--sov-accent)' : 'var(--sov-border)'}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input type="checkbox" checked={checked} onChange={() => toggleSelect(bmId)} />
                    <span style={{ fontSize: '10px', fontWeight: 800, fontFamily: 'var(--font-jetbrains-fallback)', color: sevColor(bm.severity), flexShrink: 0 }}>
                      S{bm.severity || 2}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--sov-text)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={bm.title}>
                      {bm.title}
                    </span>
                    <span style={{ fontSize: '10px', color: '#34d399', fontFamily: 'var(--font-jetbrains-fallback)', flexShrink: 0 }}>
                      {bm.folder || 'Unsorted'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        window.dispatchEvent(new CustomEvent('sovereign_focus_bookmark', { detail: bm }));
                        onCloseModal?.();
                      }}
                      style={{ padding: '3px 7px', borderRadius: '5px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Map
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditor(bm)}
                      style={{ padding: '3px 6px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-muted)', fontSize: '10px', cursor: 'pointer' }}
                    >
                      Note
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark?.(bmId)}
                      style={{ padding: '3px 6px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', cursor: 'pointer' }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                  {isEditing && (
                    <BookmarkInlineEditor
                      folders={folders}
                      foldersUnlocked={foldersUnlocked}
                      editFolder={editFolder}
                      setEditFolder={setEditFolder}
                      customFolderInput={customFolderInput}
                      setCustomFolderInput={setCustomFolderInput}
                      editTags={editTags}
                      setEditTags={setEditTags}
                      editNotes={editNotes}
                      setEditNotes={setEditNotes}
                      busy={busy}
                      onSave={() => saveEdits(bmId)}
                      onCancel={() => setEditingId(null)}
                    />
                  )}
                </div>
              );
            }

            // Intelligence Cards View
            return (
              <div
                key={bmId}
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'var(--sov-card-bg)',
                  border: `1px solid ${checked ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                    <input type="checkbox" checked={checked} onChange={() => toggleSelect(bmId)} />
                    <span style={{ padding: '1px 6px', borderRadius: '4px', background: `${sevColor(bm.severity)}20`, border: `1px solid ${sevColor(bm.severity)}55`, color: sevColor(bm.severity), fontWeight: 800 }}>
                      S{bm.severity || 2}
                    </span>
                    <span style={{ color: 'var(--sov-muted)' }}>{bm.category || 'Policy'} · {bm.location || 'Global'}</span>
                    <span style={{ padding: '1px 6px', borderRadius: '4px', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(52,211,153,0.35)', color: '#34d399', fontWeight: 700 }}>
                      {bm.folder || 'Unsorted'}
                    </span>
                  </div>
                  <span style={{ color: 'var(--sov-muted)' }}>{bm.savedAt ? new Date(bm.savedAt).toLocaleDateString() : ''}</span>
                </div>

                <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--sov-text)', lineHeight: 1.38 }}>
                  {bm.title}
                </div>

                {bm.summary && (
                  <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', lineHeight: 1.48 }}>
                    {bm.summary.slice(0, 180)}{bm.summary.length > 180 ? '...' : ''}
                  </div>
                )}

                {((bm.tags && bm.tags.length > 0) || bm.notes) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '7px 9px', borderRadius: '6px', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.22)' }}>
                    {bm.tags?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {bm.tags.map((t) => (
                          <span key={t} style={{ fontSize: '10px', color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)' }}>#{t}</span>
                        ))}
                      </div>
                    )}
                    {bm.notes && <div style={{ fontSize: '11.5px', color: 'var(--sov-amber)', lineHeight: 1.45, fontWeight: 500 }}>{bm.notes}</div>}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('sovereign_focus_bookmark', { detail: bm }));
                      onCloseModal?.();
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '5px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    <MapPin size={11} /> Locate on Map
                  </button>
                  <a
                    href={`/signal/${encodeURIComponent(bmId)}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-text)', fontSize: '10.5px', fontWeight: 600, textDecoration: 'none' }}
                  >
                    Dossier ↗
                  </a>
                  {bm.url && (
                    <a
                      href={bm.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-muted)', fontSize: '10.5px', textDecoration: 'none' }}
                    >
                      <ExternalLink size={11} /> Source
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditor(bm)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: isEditing ? 'rgba(245,158,11,0.14)' : 'transparent', color: isEditing ? '#fbbf24' : 'var(--sov-text)', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}
                  >
                    {foldersUnlocked ? <StickyNote size={11} /> : <Lock size={10} />}
                    <span>{isEditing ? 'Close Editor' : 'Folder & Notes'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark?.(bmId)}
                    style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}
                  >
                    <Trash2 size={11} /> Remove
                  </button>
                </div>

                {isEditing && (
                  <BookmarkInlineEditor
                    folders={folders}
                    foldersUnlocked={foldersUnlocked}
                    editFolder={editFolder}
                    setEditFolder={setEditFolder}
                    customFolderInput={customFolderInput}
                    setCustomFolderInput={setCustomFolderInput}
                    editTags={editTags}
                    setEditTags={setEditTags}
                    editNotes={editNotes}
                    setEditNotes={setEditNotes}
                    busy={busy}
                    onSave={() => saveEdits(bmId)}
                    onCancel={() => setEditingId(null)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <style jsx>{`
        @media (max-width: 540px) {
          .archive-view-label { display: none !important; }
          .archive-select-grid { flex: 1 1 100% !important; }
          .archive-export-row { width: 100%; justify-content: flex-end; }
        }
      `}</style>
    </div>
  );
}

function BookmarkInlineEditor({
  folders,
  foldersUnlocked,
  editFolder,
  setEditFolder,
  customFolderInput,
  setCustomFolderInput,
  editTags,
  setEditTags,
  editNotes,
  setEditNotes,
  busy,
  onSave,
  onCancel
}) {
  if (!foldersUnlocked) {
    return (
      <div style={{ marginTop: '6px', padding: '10px 12px', borderRadius: '7px', background: 'rgba(0,240,255,0.06)', border: '1px solid rgba(0,240,255,0.28)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '11.5px' }}>
        <span style={{ color: 'var(--sov-text)' }}>
          Organize saved signals with custom folders, `#tags`, and private analyst notes on <strong>Pro Analyst</strong>.
        </span>
        <a
          href="https://sovdash.com/pricing.html#pro"
          target="_blank"
          rel="noopener noreferrer"
          style={{ padding: '5px 10px', borderRadius: '6px', background: 'var(--sov-accent)', color: '#020617', fontSize: '10.5px', fontWeight: 800, textDecoration: 'none' }}
        >
          Upgrade to Pro Solo ($23/mo yr) ↗
        </a>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '6px', padding: '10px', borderRadius: '7px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <select value={editFolder} onChange={(e) => setEditFolder(e.target.value)} style={{ padding: '6px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}>
          {folders.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <input
          type="text"
          value={customFolderInput}
          onChange={(e) => setCustomFolderInput(e.target.value)}
          placeholder="Or create new folder name..."
          style={{ padding: '6px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}
        />
      </div>
      <input
        type="text"
        value={editTags}
        onChange={(e) => setEditTags(e.target.value)}
        placeholder="Tags (comma-separated, e.g. EU-AI-Act, GPAI, Q4-Brief)"
        style={{ padding: '6px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}
      />
      <textarea
        rows={2}
        value={editNotes}
        onChange={(e) => setEditNotes(e.target.value)}
        placeholder="Private analyst notes..."
        style={{ padding: '6px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px', resize: 'vertical' }}
      />
      <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
        <button type="button" onClick={onCancel} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-muted)', fontSize: '10.5px', cursor: 'pointer' }}>
          <X size={11} /> Cancel
        </button>
        <button type="button" disabled={busy} onClick={onSave} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 11px', borderRadius: '5px', border: 'none', background: '#10b981', color: '#020617', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}>
          <Check size={11} /> {busy ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}
