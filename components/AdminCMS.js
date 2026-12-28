'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  Archive,
  RotateCcw,
  Trash2,
  Edit3,
  Save,
  MapPin,
  Loader2,
  Plus,
  RefreshCw,
  Shield,
  CheckCircle2,
  AlertTriangle,
  LayoutDashboard,
  BarChart3,
  Radio,
  Send,
  Globe2,
  Rss,
  Stethoscope,
  MessageSquare,
  Users,
  Bot,
  Tv
} from 'lucide-react';
import AdminAiConsole from './AdminAiConsole';
import {
  WpDashboardView,
  WpAnalyticsSiteKitView,
  WpSocialSourcesView,
  WpTelegramView,
  WpLiveStreamsView
} from './AdminWpPanels';

const CATEGORIES = ['Conflict', 'Humanitarian', 'Disaster', 'Economic', 'Surveillance', 'Political'];
const SEVERITIES = [1, 2, 3, 4, 5];
const SEV_COLORS = { 1: '#38bdf8', 2: '#22c55e', 3: '#facc15', 4: '#ff6b35', 5: '#ff2d55' };

const TABS = [
  { id: 'dashboard', label: 'Dashboard', section: 'OVERVIEW', icon: LayoutDashboard },
  { id: 'sitekit', label: 'Analytics & Site Kit', section: 'OVERVIEW', icon: BarChart3 },
  { id: 'social', label: 'X / OSINT Feeds', section: 'DISPATCH', icon: Radio },
  { id: 'streams', label: 'Live Streams & Cams', section: 'DISPATCH', icon: Tv },
  { id: 'telegram', label: 'Telegram Broadcast', section: 'DISPATCH', icon: Send },
  { id: 'events', label: 'Map Events', section: 'REGISTRY', icon: Globe2 },
  { id: 'rss', label: 'RSS Wire', section: 'REGISTRY', icon: Rss },
  { id: 'diagnostics', label: 'Diagnostics', section: 'REGISTRY', icon: Stethoscope },
  { id: 'archive', label: 'Archive', section: 'REGISTRY', icon: Archive },
  { id: 'feedback', label: 'Feedback', section: 'REGISTRY', icon: MessageSquare },
  { id: 'accounts', label: 'Users', section: 'REGISTRY', icon: Users },
  { id: 'ai', label: 'SovDash AI', section: 'REGISTRY', icon: Bot }
];

export default function AdminCMS({ currentUser, initialTab = 'dashboard', onClose }) {
  const [activeTab, setActiveTab] = useState(initialTab || 'dashboard');
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [data, setData] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [siteSettings, setSiteSettings] = useState(null);
  const [socialSources, setSocialSources] = useState([]);
  const [customStreams, setCustomStreams] = useState([]);
  const [builtInStreamsCount, setBuiltInStreamsCount] = useState(60);
  const [syncingSocial, setSyncingSocial] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    category: 'Political',
    severity: 2,
    location: '',
    lat: '',
    lon: '',
    url: '',
    summary: '',
    status: 'published'
  });

  const [correctingCoordsItem, setCorrectingCoordsItem] = useState(null);
  const [coordsForm, setCoordsForm] = useState({
    targetId: '',
    title: '',
    newLocation: '',
    newLat: '',
    newLon: ''
  });

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [runningEngine, setRunningEngine] = useState(false);
  const [anomalyFilter, setAnomalyFilter] = useState('all');
  const [selectedAnomalyIds, setSelectedAnomalyIds] = useState(new Set());
  const [isBulkOperating, setIsBulkOperating] = useState(false);

  // Nominatim Geocode Autocomplete
  const [addressQuery, setAddressQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [activeSearchField, setActiveSearchField] = useState(null); // 'edit' | 'create' | 'correct'

  const limit = 40;
  const headers = { 'x-user-id': currentUser?.id || '', 'Content-Type': 'application/json' };

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
    setData([]);
    setTotal(0);
    setSelectedAnomalyIds(new Set());
  }, [activeTab]);

  const fetchData = useCallback(async () => {
    if (activeTab === 'ai') return;
    setLoading(true);
    try {
      const authHdr = { 'x-user-id': currentUser?.id || '' };
      if (activeTab === 'dashboard' || activeTab === 'telegram') {
        const [aRes, sRes, evRes] = await Promise.all([
          fetch('/api/admin/analytics', { headers: authHdr }),
          fetch('/api/admin/site-settings', { headers: authHdr }),
          fetch('/api/admin/events?page=1&limit=3', { headers: authHdr })
        ]);
        if (aRes.ok) setAnalyticsData(await aRes.json());
        if (sRes.ok) {
          const sj = await sRes.json();
          setSiteSettings(sj.settings || null);
        }
        if (evRes.ok) {
          const ej = await evRes.json();
          setData(ej.events || []);
          setTotal(ej.total || 0);
        }
        return;
      }

      if (activeTab === 'sitekit') {
        const [aRes, sRes] = await Promise.all([
          fetch('/api/admin/analytics', { headers: authHdr }),
          fetch('/api/admin/site-settings', { headers: authHdr })
        ]);
        if (aRes.ok) setAnalyticsData(await aRes.json());
        if (sRes.ok) {
          const sj = await sRes.json();
          setSiteSettings(sj.settings || null);
        }
        return;
      }

      if (activeTab === 'social') {
        const res = await fetch('/api/admin/social-sources', { headers: authHdr });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setSocialSources(json.sources || []);
        setTotal(json.total || 0);
        return;
      }

      if (activeTab === 'streams') {
        const res = await fetch('/api/admin/live-streams', { headers: authHdr });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        let localPreview = [];
        try {
          const raw = localStorage.getItem('sovdash_custom_live_streams_v1');
          const parsed = raw ? JSON.parse(raw) : [];
          if (Array.isArray(parsed)) localPreview = parsed;
        } catch {}
        const merged = new Map();
        for (const s of [...(json.streams || []), ...localPreview]) {
          if (s?.id) merged.set(s.id, s);
        }
        const list = Array.from(merged.values());
        setCustomStreams(list);
        setBuiltInStreamsCount(json.builtInCount || 60);
        setTotal(list.length);
        return;
      }

      let url;
      if (activeTab === 'events') url = `/api/admin/events?page=${page}&limit=${limit}&search=${encodeURIComponent(debouncedSearch)}`;
      else if (activeTab === 'rss') url = `/api/admin/rss?page=${page}&limit=${limit}&search=${encodeURIComponent(debouncedSearch)}`;
      else if (activeTab === 'feedback') url = `/api/admin/feedback?page=${page}&limit=${limit}`;
      else if (activeTab === 'diagnostics') url = `/api/admin/diagnostics`;
      else if (activeTab === 'accounts') url = `/api/admin/users?page=${page}&limit=${limit}&search=${encodeURIComponent(debouncedSearch)}`;
      else url = `/api/admin/archive?page=${page}&limit=${limit}`;

      const res = await fetch(url, { headers: authHdr });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();

      if (activeTab === 'rss') {
        setData(json.items || []);
        setTotal(json.total || 0);
      } else if (activeTab === 'feedback') {
        setData(json.suggestions || []);
        setTotal(json.total || 0);
      } else if (activeTab === 'diagnostics') {
        setData(json.anomalies || []);
        setTotal(json.anomalies?.length || 0);
      } else if (activeTab === 'accounts') {
        setData(json.users || []);
        setTotal(json.total || 0);
      } else {
        setData(json.events || []);
        setTotal(json.total || 0);
      }
    } catch (err) {
      showToast(`Load failed: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, page, debouncedSearch, currentUser?.id]);

  const handleSaveSiteSettings = async (form) => {
    const res = await fetch('/api/admin/site-settings', {
      method: 'POST',
      headers,
      body: JSON.stringify(form)
    });
    const j = await res.json();
    if (!res.ok) {
      showToast(`Save failed: ${j.error || res.status}`, 'error');
      return;
    }
    setSiteSettings(j.settings);
    showToast('Site Kit & Analytics settings saved cleanly');
  };

  const handleSyncSocialSources = async () => {
    setSyncingSocial(true);
    try {
      const res = await fetch('/api/admin/social-sources?action=sync', { method: 'POST', headers });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      showToast(`Synced ${j.eventsCollected || 0} geocoded social OSINT signals across ${j.totalHandlesChecked || 0} handles`);
      fetchData();
    } catch (err) {
      showToast(`Social sync error: ${err.message}`, 'error');
    } finally {
      setSyncingSocial(false);
    }
  };

  const handleCreateSocialSource = async (payload) => {
    const res = await fetch('/api/admin/social-sources', { method: 'POST', headers, body: JSON.stringify(payload) });
    const j = await res.json();
    if (!res.ok) {
      showToast(j.error || 'Failed to add handle', 'error');
      return;
    }
    showToast(`Added @${j.source?.handle}`);
    fetchData();
  };

  const handleToggleSocialSource = async (src) => {
    const res = await fetch('/api/admin/social-sources', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ id: src.id, enabled: !src.enabled })
    });
    if (res.ok) {
      showToast(`@${src.handle} ${!src.enabled ? 'enabled' : 'disabled'}`);
      fetchData();
    }
  };

  const handleUpdateSocialSource = async (id, patch) => {
    const res = await fetch('/api/admin/social-sources', { method: 'PATCH', headers, body: JSON.stringify({ id, ...patch }) });
    if (res.ok) {
      showToast('Source updated');
      fetchData();
    }
  };

  const handleDeleteSocialSource = async (src) => {
    if (!confirm(`Remove @${src.handle} from monitored X/OSINT sources?`)) return;
    const res = await fetch(`/api/admin/social-sources?id=${src.id}`, { method: 'DELETE', headers });
    if (res.ok) {
      showToast(`Removed @${src.handle}`);
      fetchData();
    }
  };

  const syncLocalPreviewStreams = (list) => {
    try {
      const previewOnly = list.filter((x) => x.persistedTo === 'browser_preview');
      localStorage.setItem('sovdash_custom_live_streams_v1', JSON.stringify(previewOnly));
      window.dispatchEvent(new Event('sovdash:custom-streams-updated'));
    } catch {}
  };

  const handleVerifyLiveStream = async (url) => {
    const res = await fetch('/api/admin/live-streams?action=verify', {
      method: 'POST',
      headers,
      body: JSON.stringify({ url })
    });
    return res.json();
  };

  const handleCreateLiveStream = async (payload) => {
    const res = await fetch('/api/admin/live-streams', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    const j = await res.json();
    if (!res.ok || !j.success) {
      showToast(j.error || 'Could not save stream', 'error');
      return false;
    }
    const newItem = { ...j.stream, persistedTo: j.persistedTo };
    const nextList = [newItem, ...customStreams.filter((x) => x.id !== newItem.id)];
    setCustomStreams(nextList);
    setTotal(nextList.length);
    syncLocalPreviewStreams(nextList);
    showToast(j.notice || `Added ${newItem.name} (${j.persistedTo})`, j.persistedTo === 'browser_preview' ? 'info' : 'success');
    return true;
  };

  const handleToggleLiveStream = async (src) => {
    const nextEnabled = src.enabled === false;
    if (src.persistedTo !== 'browser_preview') {
      const res = await fetch('/api/admin/live-streams', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ id: src.id, enabled: nextEnabled })
      });
      if (!res.ok) {
        showToast('Failed to update stream status', 'error');
        return;
      }
    }
    const nextList = customStreams.map((x) => (x.id === src.id ? { ...x, enabled: nextEnabled } : x));
    setCustomStreams(nextList);
    syncLocalPreviewStreams(nextList);
    showToast(`${src.name} ${nextEnabled ? 'enabled' : 'disabled'}`);
  };

  const handleDeleteLiveStream = async (src) => {
    if (!confirm(`Remove "${src.name}" from custom live streams?`)) return;
    if (src.persistedTo !== 'browser_preview') {
      await fetch(`/api/admin/live-streams?id=${encodeURIComponent(src.id)}`, { method: 'DELETE', headers }).catch(() => {});
    }
    const nextList = customStreams.filter((x) => x.id !== src.id);
    setCustomStreams(nextList);
    setTotal(nextList.length);
    syncLocalPreviewStreams(nextList);
    showToast(`Removed ${src.name}`);
  };

  const handleCopyStreamsJson = async () => {
    const payload = JSON.stringify({ updatedAt: new Date().toISOString(), streams: customStreams }, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      showToast('Copied customLiveStreams.json to clipboard');
    } catch {
      showToast('Copy failed — check browser clipboard permissions', 'error');
    }
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Debounced Nominatim location lookup
  useEffect(() => {
    if (!addressQuery || addressQuery.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsLoadingSuggestions(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(addressQuery)}&format=json&addressdetails=1&limit=5`,
          { headers: { Accept: 'application/json' } }
        );
        if (res.ok) {
          setSuggestions(await res.json());
        }
      } catch {}
      finally {
        setIsLoadingSuggestions(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [addressQuery]);

  const applySuggestion = (sug) => {
    const label = sug.display_name.split(',').slice(0, 2).join(', ');
    const lat = Number(parseFloat(sug.lat).toFixed(4));
    const lon = Number(parseFloat(sug.lon).toFixed(4));
    if (activeSearchField === 'edit') {
      const isRss = activeTab === 'rss' || editingItem?.source_table === 'rss_items';
      setEditForm((prev) => ({
        ...prev,
        location: label,
        ...(isRss ? { latitude: lat, longitude: lon } : { lat, lon })
      }));
    } else if (activeSearchField === 'create') {
      setCreateForm((prev) => ({ ...prev, location: label, lat, lon }));
    } else if (activeSearchField === 'correct') {
      setCoordsForm((prev) => ({ ...prev, newLocation: label, newLat: lat, newLon: lon }));
    }
    setSuggestions([]);
    setAddressQuery('');
    setActiveSearchField(null);
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    const isRss = activeTab === 'rss' || item.source_table === 'rss_items';
    if (!isRss) {
      setEditForm({
        title: item.title || '',
        category: item.category || 'Political',
        severity: item.severity || 1,
        location: item.location || '',
        lat: item.lat ?? '',
        lon: item.lon ?? '',
        url: item.url || '',
        summary: item.details?.summary || '',
        status: item.status || 'published'
      });
    } else {
      setEditForm({
        title: item.title || '',
        category: item.category || 'Political',
        severity: item.severity || 1,
        location: item.location || '',
        latitude: item.lat ?? item.latitude ?? '',
        longitude: item.lon ?? item.longitude ?? '',
        source: item.source || item.details?.source || '',
        summary: item.details?.summary || item.summary || '',
        url: item.url || ''
      });
    }
  };

  const handleSave = async () => {
    if (!editingItem) return;
    setSaving(true);
    try {
      const isRss = activeTab === 'rss' || editingItem.source_table === 'rss_items';
      const endpoint = isRss ? '/api/admin/rss' : '/api/admin/events';
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ id: editingItem.id, ...editForm })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Record updated cleanly');
      setEditingItem(null);
      fetchData();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('event_updated', {
            detail: {
              id: editingItem.id,
              title: editForm.title,
              category: editForm.category,
              severity: parseInt(editForm.severity),
              location: editForm.location,
              lat: parseFloat(isRss ? editForm.latitude : editForm.lat),
              lon: parseFloat(isRss ? editForm.longitude : editForm.lon),
              url: editForm.url,
              preventFocus: true,
              details: { ...editingItem.details, isRssItem: isRss, summary: editForm.summary },
              summary: editForm.summary
            }
          })
        );
      }
    } catch (err) {
      showToast(`Save failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSave = async () => {
    if (!createForm.title.trim()) {
      showToast('Title is required', 'error');
      return;
    }
    setSaving(true);
    try {
      const generatedId = `evt-${Date.now()}`;
      const res = await fetch('/api/admin/events', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: generatedId, ...createForm })
      });
      if (!res.ok) throw new Error(await res.text());
      showToast('Signal published cleanly');
      setCreatingEvent(false);
      setCreateForm({ title: '', category: 'Political', severity: 2, location: '', lat: '', lon: '', url: '', summary: '', status: 'published' });
      fetchData();
      if (typeof window !== 'undefined' && createForm.status === 'published') {
        window.dispatchEvent(
          new CustomEvent('event_updated', {
            detail: {
              id: generatedId,
              title: createForm.title,
              category: createForm.category,
              severity: parseInt(createForm.severity),
              location: createForm.location,
              lat: parseFloat(createForm.lat) || 0,
              lon: parseFloat(createForm.lon) || 0,
              url: createForm.url,
              details: { isRssItem: false, summary: createForm.summary },
              summary: createForm.summary
            }
          })
        );
      }
    } catch (err) {
      showToast(`Create failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRunEngine = async () => {
    setRunningEngine(true);
    try {
      const res = await fetch('/api/admin/ingest', { method: 'POST', headers });
      if (!res.ok) throw new Error('OSINT Ingest failed');
      const d = await res.json();
      if (!d.success) throw new Error(d.error || 'Failed');
      showToast('OSINT ingestion run completed');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRunningEngine(false);
    }
  };

  const handleArchive = async (item) => {
    if (!confirm(`Archive "${(item.title || '').slice(0, 60)}"?`)) return;
    try {
      const isRss = activeTab === 'rss' || item.source_table === 'rss_items';
      const endpoint = isRss ? '/api/admin/rss' : '/api/admin/events';
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ id: item.id, title: item.title || '', url: item.url || '' })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Moved to archive');
      fetchData();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('event_updated', { detail: { id: item.id, archived: true, title: item.title, url: item.url } }));
      }
    } catch (err) {
      showToast(`Archive failed: ${err.message}`, 'error');
    }
  };

  const handlePurge = async (item) => {
    if (!confirm(`Permanently purge "${(item.title || '').slice(0, 60)}" from the active tables?`)) return;
    try {
      const isRss = item.source_table === 'rss_items';
      const endpoint = isRss ? '/api/admin/rss' : '/api/admin/events';
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ id: item.id, permanent: true, title: item.title || '', url: item.url || '' })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Record purged');
      fetchData();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('event_updated', { detail: { id: item.id, archived: true, title: item.title, url: item.url } }));
      }
    } catch (err) {
      showToast(`Purge failed: ${err.message}`, 'error');
    }
  };

  const handleRestore = async (item) => {
    try {
      const res = await fetch('/api/admin/archive', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: item.id })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Restored to live feed');
      fetchData();
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('event_updated'));
    } catch (err) {
      showToast(`Restore failed: ${err.message}`, 'error');
    }
  };

  const handlePermanentArchiveDelete = async (item) => {
    if (!confirm(`Permanently delete archived record "${(item.title || '').slice(0, 60)}"?`)) return;
    try {
      const res = await fetch('/api/admin/archive', {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ id: item.id })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Archived item removed');
      fetchData();
    } catch (err) {
      showToast(`Delete failed: ${err.message}`, 'error');
    }
  };

  const handleFeedbackDelete = async (item) => {
    if (!confirm(`Resolve & delete feedback "${(item.subject || '').slice(0, 50)}"?`)) return;
    try {
      const res = await fetch('/api/admin/feedback', {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ id: item.id })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Feedback resolved');
      fetchData();
    } catch (err) {
      showToast(`Delete failed: ${err.message}`, 'error');
    }
  };

  const handleUpdateUserRole = async (userId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'analyst' : 'admin';
    if (!confirm(`Change user role to ${newRole}?`)) return;
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ id: userId, role: newRole })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast(`Role updated to ${newRole}`);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm('Permanently delete this user account?')) return;
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ id: userId })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('User account deleted');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleBulkAction = async (actionType) => {
    if (selectedAnomalyIds.size === 0) return;
    if (!confirm(`${actionType === 'purge' ? 'Permanently purge' : 'Archive'} ${selectedAnomalyIds.size} selected records?`)) return;
    setIsBulkOperating(true);
    try {
      let okCount = 0;
      for (const item of data.filter((d) => selectedAnomalyIds.has(d.id))) {
        const isRss = item.source_table === 'rss_items';
        const res = await fetch(isRss ? '/api/admin/rss' : '/api/admin/events', {
          method: 'DELETE',
          headers,
          body: JSON.stringify({ id: item.id, permanent: actionType === 'purge', title: item.title || '', url: item.url || '' })
        });
        if (res.ok) okCount++;
      }
      showToast(`Processed ${okCount} anomalies`);
      setSelectedAnomalyIds(new Set());
      fetchData();
    } finally {
      setIsBulkOperating(false);
    }
  };

  const handleBulkResolveCoords = async () => {
    if (selectedAnomalyIds.size === 0) return;
    if (!confirm(`Mark ${selectedAnomalyIds.size} missing-coordinate items as Global (0, 0)?`)) return;
    setIsBulkOperating(true);
    try {
      let okCount = 0;
      for (const item of data.filter((d) => selectedAnomalyIds.has(d.id))) {
        const isRss = item.source_table === 'rss_items';
        const res = await fetch(isRss ? '/api/admin/rss' : '/api/admin/events', {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            id: item.id,
            ...(isRss ? { latitude: 0, longitude: 0 } : { lat: 0, lon: 0 }),
            location: item.location || 'Global (Resolved)'
          })
        });
        if (res.ok) okCount++;
      }
      showToast(`Resolved coordinates on ${okCount} items`);
      setSelectedAnomalyIds(new Set());
      fetchData();
    } finally {
      setIsBulkOperating(false);
    }
  };

  const handleCorrectCoordsClick = (item) => {
    const rawTitle = (item.subject || '').replace('Incorrect Coordinates for: ', '').trim();
    const detailsStr = typeof item.details === 'string' ? item.details : item.details?.details || '';
    const match = detailsStr.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    setCoordsForm({
      targetId: item.targetId || item.target_id || '',
      title: rawTitle || 'Reported Signal',
      newLocation: '',
      newLat: match ? match[1] : '',
      newLon: match ? match[2] : ''
    });
    setCorrectingCoordsItem(item);
  };

  const handleSaveCoordsCorrection = async () => {
    if (!coordsForm.newLocation.trim()) {
      showToast('Location label is required', 'error');
      return;
    }
    setSaving(true);
    try {
      const targetId = coordsForm.targetId;
      const isRss = targetId && (targetId.startsWith('rss-') || targetId.includes('http'));
      const endpoint = targetId && isRss ? '/api/admin/rss' : '/api/admin/events';
      const method = targetId ? 'PATCH' : 'POST';
      const payload = targetId
        ? isRss
          ? { id: targetId, location: coordsForm.newLocation, latitude: parseFloat(coordsForm.newLat), longitude: parseFloat(coordsForm.newLon) }
          : { id: targetId, location: coordsForm.newLocation, lat: parseFloat(coordsForm.newLat), lon: parseFloat(coordsForm.newLon) }
        : {
            id: `evt-${Date.now()}`,
            title: coordsForm.title,
            category: 'Political',
            severity: 3,
            location: coordsForm.newLocation,
            lat: parseFloat(coordsForm.newLat) || 0,
            lon: parseFloat(coordsForm.newLon) || 0,
            summary: 'Coordinate correction published via CMS.'
          };
      const res = await fetch(endpoint, { method, headers, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Coordinates updated');
      setCorrectingCoordsItem(null);
      fetchData();
    } catch (err) {
      showToast(`Correction failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const visibleRows = data.filter((item) => {
    if (activeTab !== 'diagnostics') return true;
    const type = String(item.anomalyType || '').toLowerCase();
    if (anomalyFilter === 'duplicates') return type.includes('duplicate');
    if (anomalyFilter === 'missing_coords') return type.includes('coord') || type.includes('missing');
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div
      className="sov-modal-shell"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        color: 'var(--sov-text)'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '1280px',
          height: 'min(92vh, 880px)',
          background: 'var(--sov-panel-bg)',
          border: '1px solid var(--sov-border)',
          borderRadius: '14px',
          boxShadow: 'var(--sov-shadow, 0 24px 60px rgba(0, 0, 0, 0.55))',
          display: 'flex',
          flexDirection: 'row',
          overflow: 'hidden'
        }}
      >
        {/* WordPress-Style Left Dark Sidebar (Desktop) */}
        <aside
          className="hidden md:flex"
          style={{
            width: '216px',
            flexShrink: 0,
            background: '#1d2327',
            borderRight: '1px solid rgba(148,163,184,0.18)',
            flexDirection: 'column',
            padding: '14px 8px',
            gap: '4px',
            color: '#f0f0f1',
            overflowY: 'auto'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 10px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', marginBottom: '4px' }}>
            <Shield size={18} color="#38bdf8" />
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#ffffff' }}>WP-Admin</div>
              <div style={{ fontSize: '9.5px', color: '#9ca3af' }}>SovDash Control Plane</div>
            </div>
          </div>
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '9px',
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 11px',
                  borderRadius: '6px',
                  border: 'none',
                  borderLeft: active ? '3px solid #38bdf8' : '3px solid transparent',
                  background: active ? '#2271b1' : 'transparent',
                  color: active ? '#ffffff' : '#dcdcde',
                  fontSize: '12px',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer'
                }}
              >
                {Icon && <Icon size={14} />}
                <span>{t.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace Pane */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Top Bar */}
          <header
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
              padding: '12px 18px',
              borderBottom: '1px solid var(--sov-border)',
              background: 'var(--sov-card-bg)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Shield size={18} style={{ color: 'var(--sov-accent)' }} />
              <div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)', letterSpacing: '0.02em' }}>
                  Sovereign Observatory Admin · {TABS.find((x) => x.id === activeTab)?.label || 'Console'}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>
                  Analytics, X/OSINT Feeds, Telegram Dispatch &amp; Signal Moderation
                </div>
              </div>
            </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setCreatingEvent(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: '1px solid rgba(16, 185, 129, 0.5)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: 'var(--sov-emerald)',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Plus size={13} />
              <span>New Signal</span>
            </button>

            <button
              type="button"
              onClick={handleRunEngine}
              disabled={runningEngine}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-panel-bg)',
                color: 'var(--sov-sky)',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={12} className={runningEngine ? 'animate-spin' : ''} />
              <span>{runningEngine ? 'Ingesting...' : 'Run OSINT Ingest'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close CMS"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '7px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-panel-bg)',
                color: 'var(--sov-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </header>

          {analyticsData?.postgresConnected === false && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 18px',
                background: 'rgba(245, 158, 11, 0.14)',
                borderBottom: '1px solid rgba(245, 158, 11, 0.4)',
                color: 'var(--sov-amber)',
                fontSize: '12px',
                fontWeight: 600
              }}
            >
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span>
                Read-Only Snapshot Mode — Neon Postgres monthly quota reached (resets Jan 1). Viewing live bundled snapshots; database writes resume automatically after reset.
              </span>
            </div>
          )}

          {/* Mobile Compact Tabs + Contextual Search/Diagnostics Controls */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              padding: '9px 18px',
              borderBottom: '1px solid var(--sov-border)'
            }}
          >
            <div className="sov-subnav-scroll md:hidden" style={{ flex: '1 1 100%' }}>
              {TABS.map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '7px',
                      border: active ? '1px solid var(--sov-accent)' : '1px solid var(--sov-border)',
                      background: active ? 'var(--sov-card-bg)' : 'transparent',
                      color: active ? 'var(--sov-accent)' : 'var(--sov-text)',
                      fontSize: '11px',
                      fontWeight: active ? 800 : 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer'
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

          {['events', 'rss', 'accounts'].includes(activeTab) && (
            <div style={{ position: 'relative', flex: '0 1 280px', minWidth: '200px' }}>
              <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--sov-muted)' }} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, location, email..."
                style={{
                  width: '100%',
                  padding: '7px 10px 7px 30px',
                  borderRadius: '7px',
                  border: '1px solid var(--sov-border)',
                  background: 'var(--sov-card-bg)',
                  color: 'var(--sov-text)',
                  fontSize: '12px'
                }}
              />
            </div>
          )}

          {activeTab === 'diagnostics' && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { id: 'all', label: 'All' },
                { id: 'duplicates', label: 'Duplicates' },
                { id: 'missing_coords', label: 'Missing Coords' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAnomalyFilter(f.id)}
                  style={{
                    padding: '5px 9px',
                    borderRadius: '6px',
                    border: anomalyFilter === f.id ? '1px solid var(--sov-amber)' : '1px solid var(--sov-border)',
                    background: anomalyFilter === f.id ? 'var(--sov-card-bg)' : 'transparent',
                    color: anomalyFilter === f.id ? 'var(--sov-amber)' : 'var(--sov-muted)',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {f.label}
                </button>
              ))}
              {selectedAnomalyIds.size > 0 && (
                <>
                  <button
                    type="button"
                    disabled={isBulkOperating}
                    onClick={handleBulkResolveCoords}
                    style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(56,189,248,0.4)', background: 'rgba(56,189,248,0.12)', color: 'var(--sov-sky)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Resolve Coords ({selectedAnomalyIds.size})
                  </button>
                  <button
                    type="button"
                    disabled={isBulkOperating}
                    onClick={() => handleBulkAction('archive')}
                    style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(250,204,21,0.4)', background: 'rgba(250,204,21,0.12)', color: 'var(--sov-amber)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Archive ({selectedAnomalyIds.size})
                  </button>
                  <button
                    type="button"
                    disabled={isBulkOperating}
                    onClick={() => handleBulkAction('purge')}
                    style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(244,63,94,0.45)', background: 'rgba(244,63,94,0.14)', color: 'var(--sov-danger)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Purge ({selectedAnomalyIds.size})
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Toast Banner */}
        {toast && (
          <div
            style={{
              margin: '10px 18px 0',
              padding: '8px 12px',
              borderRadius: '7px',
              border: `1px solid ${toast.type === 'error' ? 'rgba(244,63,94,0.5)' : 'rgba(16,185,129,0.5)'}`,
              background: toast.type === 'error' ? 'rgba(244,63,94,0.12)' : 'rgba(16,185,129,0.12)',
              color: toast.type === 'error' ? 'var(--sov-danger)' : 'var(--sov-emerald)',
              fontSize: '12px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '7px'
            }}
          >
            {toast.type === 'error' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
            <span>{toast.msg}</span>
          </div>
        )}

        {/* Scrollable Content List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {activeTab === 'dashboard' ? (
            <WpDashboardView
              analytics={analyticsData}
              onNavigate={setActiveTab}
              onRunSocialSync={handleSyncSocialSources}
              syncingSocial={syncingSocial}
            />
          ) : activeTab === 'sitekit' ? (
            <WpAnalyticsSiteKitView
              analytics={analyticsData}
              siteSettings={siteSettings}
              onSaveSettings={handleSaveSiteSettings}
            />
          ) : activeTab === 'social' ? (
            <WpSocialSourcesView
              sources={socialSources}
              syncing={syncingSocial}
              onSyncNow={handleSyncSocialSources}
              onCreate={handleCreateSocialSource}
              onToggle={handleToggleSocialSource}
              onUpdate={handleUpdateSocialSource}
              onDelete={handleDeleteSocialSource}
            />
          ) : activeTab === 'streams' ? (
            <WpLiveStreamsView
              streams={customStreams}
              builtInCount={builtInStreamsCount}
              onVerify={handleVerifyLiveStream}
              onCreate={handleCreateLiveStream}
              onToggle={handleToggleLiveStream}
              onDelete={handleDeleteLiveStream}
              onCopyJson={handleCopyStreamsJson}
            />
          ) : activeTab === 'telegram' ? (
            <WpTelegramView sampleEvent={data?.[0]} siteSettings={siteSettings} />
          ) : activeTab === 'ai' ? (
            <AdminAiConsole currentUser={currentUser} onToast={showToast} />
          ) : loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '48px', color: 'var(--sov-muted)', fontSize: '13px' }}>
              <Loader2 size={16} className="animate-spin" />
              <span>Loading registry records...</span>
            </div>
          ) : visibleRows.length === 0 ? (
            <div style={{ padding: '42px 24px', textAlign: 'center', color: 'var(--sov-muted)', fontSize: '12.5px', border: '1px dashed var(--sov-border)', borderRadius: '10px', lineHeight: 1.55 }}>
              {activeTab === 'feedback'
                ? 'Feedback queue is paused while Neon Postgres is in Read-Only Snapshot Mode (monthly quota resets Jan 1). Submitted feedback will reappear automatically.'
                : activeTab === 'archive'
                  ? 'Archived database records are paused while Neon Postgres is in Read-Only Snapshot Mode (resets Jan 1).'
                  : 'No records found for this view.'}
            </div>
          ) : (
            visibleRows.map((item, idx) => {
              const rowKey = item.id || `${activeTab}-${idx}`;
              if (activeTab === 'accounts') {
                return (
                  <div
                    key={rowKey}
                    style={{
                      background: 'var(--sov-card-bg)',
                      border: '1px solid var(--sov-border)',
                      borderRadius: '8px',
                      padding: '11px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--sov-text)' }}>
                        {item.name || item.email} <span style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>({item.email})</span>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                        Role: <strong style={{ color: item.role === 'admin' ? 'var(--sov-amber)' : 'var(--sov-sky)' }}>{item.role || 'analyst'}</strong> · Tier: {item.tier || 'free'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleUpdateUserRole(item.id, item.role)}
                        style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-sky)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Toggle Role
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(item.id)}
                        style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(244,63,94,0.4)', background: 'rgba(244,63,94,0.1)', color: 'var(--sov-danger)', fontSize: '11px', cursor: 'pointer' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              }

              if (activeTab === 'feedback') {
                return (
                  <div
                    key={rowKey}
                    style={{
                      background: 'var(--sov-card-bg)',
                      border: '1px solid var(--sov-border)',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}
                  >
                    <div style={{ flex: '1 1 320px' }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--sov-text)' }}>{item.subject || 'User Report'}</div>
                      <div style={{ fontSize: '12px', color: 'var(--sov-muted)', marginTop: '3px', lineHeight: 1.5 }}>
                        {typeof item.details === 'string' ? item.details : item.details?.details || 'No additional notes'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleCorrectCoordsClick(item)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-sky)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        <MapPin size={12} /> Fix Coords
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedbackDelete(item)}
                        style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(244,63,94,0.4)', background: 'rgba(244,63,94,0.1)', color: 'var(--sov-danger)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                );
              }

              const sevColor = SEV_COLORS[item.severity] || '#38bdf8';
              const latVal = item.lat ?? item.latitude;
              const lonVal = item.lon ?? item.longitude;

              return (
                <div
                  key={rowKey}
                  style={{
                    background: 'var(--sov-card-bg)',
                    border: '1px solid var(--sov-border)',
                    borderRadius: '8px',
                    padding: '11px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 420px', minWidth: 0 }}>
                    {activeTab === 'diagnostics' && (
                      <input
                        type="checkbox"
                        checked={selectedAnomalyIds.has(item.id)}
                        onChange={() =>
                          setSelectedAnomalyIds((prev) => {
                            const next = new Set(prev);
                            next.has(item.id) ? next.delete(item.id) : next.add(item.id);
                            return next;
                          })
                        }
                        style={{ marginTop: '4px', cursor: 'pointer' }}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '3px' }}>
                        <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800, color: sevColor, border: `1px solid ${sevColor}55`, padding: '1px 6px', borderRadius: '4px' }}>
                          SEV-{item.severity || 1} · {item.category || 'Political'}
                        </span>
                        {item.anomalyType && (
                          <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, color: 'var(--sov-amber)' }}>
                            [{item.anomalyType}]
                          </span>
                        )}
                        <span style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>
                          {item.location || 'Global'} {latVal != null && lonVal != null ? `(${Number(latVal).toFixed(2)}, ${Number(lonVal).toFixed(2)})` : ''}
                        </span>
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sov-text)', lineHeight: 1.35 }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--sov-muted)', marginTop: '2px' }}>
                        {item.source || item.details?.source || 'Observatory'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {activeTab === 'archive' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRestore(item)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', borderRadius: '6px', border: '1px solid rgba(16,185,129,0.45)', background: 'rgba(16,185,129,0.12)', color: 'var(--sov-emerald)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          <RotateCcw size={12} /> Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePermanentArchiveDelete(item)}
                          style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(244,63,94,0.4)', background: 'rgba(244,63,94,0.1)', color: 'var(--sov-danger)', fontSize: '11px', cursor: 'pointer' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-sky)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(item)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(250,204,21,0.4)', background: 'rgba(250,204,21,0.1)', color: 'var(--sov-amber)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          <Archive size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePurge(item)}
                          style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid rgba(244,63,94,0.4)', background: 'rgba(244,63,94,0.1)', color: 'var(--sov-danger)', fontSize: '11px', cursor: 'pointer' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Footer */}
        <footer
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 18px',
            borderTop: '1px solid var(--sov-border)',
            background: 'var(--sov-card-bg)',
            fontSize: '11.5px',
            fontFamily: 'var(--font-jetbrains-fallback)'
          }}
        >
          <span style={{ color: 'var(--sov-muted)' }}>
            Page {page} of {totalPages}
          </span>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', opacity: page <= 1 ? 0.45 : 1, cursor: 'pointer' }}
            >
              <ChevronLeft size={13} /> Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', opacity: page >= totalPages ? 0.45 : 1, cursor: 'pointer' }}
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
        </footer>
        </div>
      </div>

      {/* Shared Edit / Create / Coordinate Fix Modal */}
      {(editingItem || creatingEvent || correctingCoordsItem) && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100005,
            background: 'rgba(2, 6, 23, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '520px',
              background: 'var(--sov-panel-bg)',
              border: '1px solid var(--sov-border)',
              borderRadius: '12px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)' }}>
                {correctingCoordsItem ? 'Correct Signal Coordinates' : creatingEvent ? 'Publish New Observatory Signal' : 'Edit Signal Record'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setCreatingEvent(false);
                  setCorrectingCoordsItem(null);
                  setSuggestions([]);
                }}
                style={{ background: 'transparent', border: 'none', color: 'var(--sov-muted)', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            {correctingCoordsItem ? (
              <>
                <div style={{ fontSize: '12px', color: 'var(--sov-muted)' }}>{coordsForm.title}</div>
                <input
                  type="text"
                  placeholder="Search city or country to geocode..."
                  value={addressQuery}
                  onChange={(e) => {
                    setActiveSearchField('correct');
                    setAddressQuery(e.target.value);
                  }}
                  style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
                />
                {suggestions.length > 0 && activeSearchField === 'correct' && (
                  <div style={{ border: '1px solid var(--sov-border)', borderRadius: '6px', background: 'var(--sov-card-bg)' }}>
                    {suggestions.map((s) => (
                      <button
                        key={s.place_id}
                        type="button"
                        onClick={() => applySuggestion(s)}
                        style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', border: 'none', borderBottom: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-text)', fontSize: '11.5px', cursor: 'pointer' }}
                      >
                        {s.display_name}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  placeholder="Location Name"
                  value={coordsForm.newLocation}
                  onChange={(e) => setCoordsForm((p) => ({ ...p, newLocation: e.target.value }))}
                  style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="Latitude"
                    value={coordsForm.newLat}
                    onChange={(e) => setCoordsForm((p) => ({ ...p, newLat: e.target.value }))}
                    style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
                  />
                  <input
                    type="text"
                    placeholder="Longitude"
                    value={coordsForm.newLon}
                    onChange={(e) => setCoordsForm((p) => ({ ...p, newLon: e.target.value }))}
                    style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
                  />
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveCoordsCorrection}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px', borderRadius: '7px', border: 'none', background: 'var(--sov-accent)', color: '#020617', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
                >
                  <Save size={14} /> {saving ? 'Saving...' : 'Save Coordinates'}
                </button>
              </>
            ) : (
              (() => {
                const isCreate = creatingEvent;
                const form = isCreate ? createForm : editForm;
                const setForm = isCreate ? setCreateForm : setEditForm;
                const isRss = !isCreate && (activeTab === 'rss' || editingItem?.source_table === 'rss_items');
                const latKey = isRss ? 'latitude' : 'lat';
                const lonKey = isRss ? 'longitude' : 'lon';

                return (
                  <>
                    <input
                      type="text"
                      placeholder="Headline / Title"
                      value={form.title || ''}
                      onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                      style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <select
                        value={form.category || 'Political'}
                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                        style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <select
                        value={form.severity || 2}
                        onChange={(e) => setForm((p) => ({ ...p, severity: Number(e.target.value) }))}
                        style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
                      >
                        {SEVERITIES.map((s) => (
                          <option key={s} value={s}>Severity {s}</option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      placeholder="Autocomplete city/country via Nominatim..."
                      value={addressQuery}
                      onChange={(e) => {
                        setActiveSearchField(isCreate ? 'create' : 'edit');
                        setAddressQuery(e.target.value);
                      }}
                      style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
                    />
                    {isLoadingSuggestions && <div style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>Searching coordinates...</div>}
                    {suggestions.length > 0 && activeSearchField === (isCreate ? 'create' : 'edit') && (
                      <div style={{ border: '1px solid var(--sov-border)', borderRadius: '6px', background: 'var(--sov-card-bg)' }}>
                        {suggestions.map((s) => (
                          <button
                            key={s.place_id}
                            type="button"
                            onClick={() => applySuggestion(s)}
                            style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', border: 'none', borderBottom: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-text)', fontSize: '11.5px', cursor: 'pointer' }}
                          >
                            {s.display_name}
                          </button>
                        ))}
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Location"
                        value={form.location || ''}
                        onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                        style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
                      />
                      <input
                        type="text"
                        placeholder="Lat"
                        value={form[latKey] ?? ''}
                        onChange={(e) => setForm((p) => ({ ...p, [latKey]: e.target.value }))}
                        style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
                      />
                      <input
                        type="text"
                        placeholder="Lon"
                        value={form[lonKey] ?? ''}
                        onChange={(e) => setForm((p) => ({ ...p, [lonKey]: e.target.value }))}
                        style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Verified Source URL (https://...)"
                      value={form.url || ''}
                      onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
                      style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
                    />
                    <textarea
                      rows={3}
                      placeholder="Brief intelligence summary..."
                      value={form.summary || ''}
                      onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                      style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px', resize: 'vertical' }}
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={isCreate ? handleCreateSave : handleSave}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px', borderRadius: '7px', border: 'none', background: 'var(--sov-accent)', color: '#020617', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
                    >
                      <Save size={14} /> {saving ? 'Saving...' : isCreate ? 'Publish Signal' : 'Save Changes'}
                    </button>
                  </>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}
