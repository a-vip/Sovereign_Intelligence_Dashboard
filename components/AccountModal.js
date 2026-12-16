'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Shield,
  Key,
  Mail,
  User,
  ShieldAlert,
  X,
  ChevronRight,
  Check,
  LogOut,
  Settings,
  MessageSquare,
  Globe,
  Bookmark,
  CreditCard,
  LayoutDashboard,
  BarChart3,
  Eye,
  RotateCcw,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  Users,
  EyeOff
} from 'lucide-react';
import SavedArchivePanel from './SavedArchivePanel';

const TIER_SIM_CARDS = [
  {
    id: 'explorer',
    label: 'Explorer',
    price: '$0 / forever',
    accent: '#94a3b8',
    summary: '10 AI queries/mo · 21d window · 25 saved bookmarks · Dry-run watchlists only · No CSV/API/folders'
  },
  {
    id: 'pro',
    label: 'Pro Analyst (Solo)',
    price: '$29/mo · $23/mo yr',
    accent: '#00f0ff',
    summary: '1 seat · 250 AI queries/mo · 90d window · 5 email watchlists · 500 bookmarks + folders & CSV/JSON exports'
  },
  {
    id: 'team',
    label: 'Team & API',
    price: '$129/mo · $103/mo yr',
    accent: '#34d399',
    summary: '5 seats · 2,000 pooled AI · 25k API/MCP · Team Document RAG (25 PDFs) · Webhooks, Geofences & Audit Packs'
  },
  {
    id: 'enterprise',
    label: 'Enterprise / Admin',
    price: 'Custom / Full Access',
    accent: '#c084fc',
    summary: 'Unlimited quotas, seats, private corpora, custom VPC/SSO, and full admin capabilities'
  }
];

function QuotaMeter({ label, used = 0, limit = null, accent = '#00f0ff', note = '' }) {
  const isUnlimited = limit === null || limit === undefined || limit >= 50000;
  const pct = isUnlimited ? 12 : limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const warn = !isUnlimited && limit > 0 && pct >= 80;
  const barColor = warn ? '#f59e0b' : accent;
  return (
    <div style={{ padding: '11px 13px', borderRadius: '9px', background: 'var(--sov-card-bg)', border: `1px solid ${warn ? 'rgba(245,158,11,0.42)' : 'var(--sov-border)'}`, display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '6px' }}>
        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--sov-text)' }}>{label}</span>
        <span style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800, color: barColor }}>
          {used.toLocaleString()} / {isUnlimited ? '∞' : limit.toLocaleString()}
        </span>
      </div>
      <div style={{ height: '5px', borderRadius: '999px', background: 'rgba(148,163,184,0.18)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: barColor, borderRadius: '999px', transition: 'width 0.3s ease' }} />
      </div>
      {note && <span style={{ fontSize: '10px', color: 'var(--sov-muted)' }}>{note}</span>}
    </div>
  );
}

export default function AccountModal({
  onClose,
  currentUser,
  onAuthSuccess,
  handleLogout,
  initialTab = 'overview',
  prefilledSuggestion = null,
  onOpenAuth = null,
  onOpenAdminCms = null
}) {
  const normalizeInitialTab = (tab) => {
    if (tab === 'profile' || tab === 'overview') return currentUser ? 'overview' : 'system';
    if (tab === 'security') return currentUser ? 'profile' : 'system';
    return tab || (currentUser ? 'overview' : 'system');
  };

  const [activeTab, setActiveTab] = useState(() => normalizeInitialTab(initialTab));
  const [didHydrateInitialTab, setDidHydrateInitialTab] = useState(() => Boolean(currentUser));
  const [sessionData, setSessionData] = useState(null);
  const [loadingSession, setLoadingSession] = useState(false);

  useEffect(() => {
    if (currentUser && !didHydrateInitialTab) {
      setDidHydrateInitialTab(true);
      setActiveTab(normalizeInitialTab(initialTab));
    }
  }, [currentUser, didHydrateInitialTab, initialTab]);

  // Guest inputs for feedback
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  // Credential update wizard states
  const [wizardType, setWizardType] = useState('');
  const [wizardStep, setWizardStep] = useState(1);
  const [pwAuthMode, setPwAuthMode] = useState('email'); // 'email' | 'password'
  const [authPassword, setAuthPassword] = useState('');
  const [pwCode, setPwCode] = useState('');
  const [pwCodeMeta, setPwCodeMeta] = useState(null);
  const [newName, setNewName] = useState(currentUser?.fullName || '');
  const [newEmail, setNewEmail] = useState(currentUser?.email || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Synced Preferences
  const [uiTheme, setUiTheme] = useState('obsidian');
  const [mapStyle, setMapStyle] = useState('tactical');
  const [mapMode, setMapMode] = useState('3d');
  const [vectorTheme, setVectorTheme] = useState('obsidian');
  const [autoRotate, setAutoRotate] = useState(true);
  const [tickerSpeed, setTickerSpeed] = useState('slow');
  const [minSeverity, setMinSeverity] = useState(1);
  const [savedViewMode, setSavedViewMode] = useState('cards');
  const [savedSortBy, setSavedSortBy] = useState('saved_desc');
  const [prefSyncMsg, setPrefSyncMsg] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Suggestions states
  const [suggestionType, setSuggestionType] = useState('general');
  const [suggestionSubject, setSuggestionSubject] = useState('');
  const [suggestionDetails, setSuggestionDetails] = useState('');
  const [suggestionTargetId, setSuggestionTargetId] = useState('');
  const [suggestionScreenshot, setSuggestionScreenshot] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [successSuggestions, setSuccessSuggestions] = useState(false);
  const [errorSuggestions, setErrorSuggestions] = useState(null);

  // Bookmarks states
  const [bookmarks, setBookmarks] = useState([]);
  const [loadingBookmarks, setLoadingBookmarks] = useState(false);

  // License Key states
  const [licenseInput, setLicenseInput] = useState(currentUser?.licenseKey || '');
  const [licenseEmail, setLicenseEmail] = useState(currentUser?.email || '');
  const [licenseStatus, setLicenseStatus] = useState(null);
  const [licenseLoading, setLicenseLoading] = useState(false);

  // Admin Impersonation states
  const [simBusy, setSimBusy] = useState(false);
  const [simFeedback, setSimFeedback] = useState(null);
  const [hideSimBar, setHideSimBar] = useState(false);

  const loadSessionInfo = useCallback(async () => {
    setLoadingSession(true);
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' });
      if (!res.ok) return;
      const json = await res.json();
      setSessionData(json);
      if (json?.preferences && typeof json.preferences === 'object') {
        const p = json.preferences;
        if (p.uiTheme) setUiTheme(p.uiTheme);
        if (p.mapStyle) setMapStyle(p.mapStyle);
        if (p.mapMode) setMapMode(p.mapMode);
        if (p.vectorTheme) setVectorTheme(p.vectorTheme);
        if (p.autoRotate !== undefined) setAutoRotate(Boolean(p.autoRotate));
        if (p.tickerSpeed) setTickerSpeed(p.tickerSpeed);
        if (p.minSeverity) setMinSeverity(Number(p.minSeverity));
        if (p.savedViewMode) setSavedViewMode(p.savedViewMode);
        if (p.savedSortBy) setSavedSortBy(p.savedSortBy);
      }
    } catch {
    } finally {
      setLoadingSession(false);
    }
  }, []);

  const loadBookmarks = useCallback(async () => {
    setLoadingBookmarks(true);
    try {
      const localRaw = typeof window !== 'undefined' ? localStorage.getItem('sovdash_bookmarks') : null;
      const localList = localRaw ? JSON.parse(localRaw) : [];
      if (currentUser?.email) {
        const res = await fetch('/api/bookmarks', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.bookmarks)) {
            setBookmarks(data.bookmarks);
            setLoadingBookmarks(false);
            return;
          }
        }
      }
      setBookmarks(Array.isArray(localList) ? localList : []);
    } catch {
      setBookmarks([]);
    } finally {
      setLoadingBookmarks(false);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    loadSessionInfo();
    loadBookmarks();
    const onSyncBm = () => loadBookmarks();
    const onSyncSess = () => loadSessionInfo();
    window.addEventListener('sovereign_bookmarks_changed', onSyncBm);
    window.addEventListener('sovereign_session_refresh', onSyncSess);
    return () => {
      window.removeEventListener('sovereign_bookmarks_changed', onSyncBm);
      window.removeEventListener('sovereign_session_refresh', onSyncSess);
    };
  }, [loadBookmarks, loadSessionInfo]);

  useEffect(() => {
    if (prefilledSuggestion) {
      if (prefilledSuggestion.type) setSuggestionType(prefilledSuggestion.type);
      if (prefilledSuggestion.subject) setSuggestionSubject(prefilledSuggestion.subject);
      if (prefilledSuggestion.targetId) setSuggestionTargetId(prefilledSuggestion.targetId);
      if (prefilledSuggestion.details) setSuggestionDetails(prefilledSuggestion.details);
      setSuccessSuggestions(false);
      setErrorSuggestions(null);
    }
  }, [prefilledSuggestion]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setUiTheme(localStorage.getItem('sovdash_ui_theme') || 'light');
    setMapStyle(localStorage.getItem('operator_pref_mapStyle') || 'light');
    setMapMode(localStorage.getItem('sovdash_map_mode_v2') || 'vector');
    setVectorTheme(localStorage.getItem('operator_pref_vectorTheme') || localStorage.getItem('sovdash_vector_theme') || 'blueprint');
    setAutoRotate(localStorage.getItem('operator_pref_autoRotate') !== 'false');
    setTickerSpeed(localStorage.getItem('operator_pref_tickerSpeed') || 'normal');
    setMinSeverity(parseInt(localStorage.getItem('operator_pref_minSeverity') || '1', 10));
    setSavedViewMode(localStorage.getItem('operator_pref_savedViewMode') || 'cards');
    setSavedSortBy(localStorage.getItem('operator_pref_savedSortBy') || 'saved_desc');
    setHideSimBar(localStorage.getItem('sov_admin_bar_hidden') === 'true');
  }, []);

  const toggleSimBar = () => {
    const next = !hideSimBar;
    setHideSimBar(next);
    try {
      localStorage.setItem('sov_admin_bar_hidden', next ? 'true' : 'false');
      window.dispatchEvent(new Event('sovereign_admin_bar_toggle'));
    } catch {}
  };

  const handlePreferenceChange = async (key, value) => {
    try {
      if (key === 'uiTheme') {
        localStorage.setItem('sovdash_ui_theme', value);
        document.documentElement.setAttribute('data-ui-theme', value);
        if (value === 'light') document.documentElement.classList.add('editorial-light');
        else document.documentElement.classList.remove('editorial-light');
      } else if (key === 'mapMode') {
        localStorage.setItem('sovdash_map_mode_v2', value);
      } else if (key === 'vectorTheme') {
        localStorage.setItem('operator_pref_vectorTheme', value);
        localStorage.setItem('sovdash_vector_theme', value);
      } else {
        localStorage.setItem(`operator_pref_${key}`, String(value));
      }
      window.dispatchEvent(new Event('operator_pref_changed'));
      if (key === 'mapMode' && value === '3d') {
        window.dispatchEvent(new Event('sovdash_force_3d'));
      }
    } catch {}

    if (key === 'uiTheme') setUiTheme(value);
    if (key === 'mapStyle') setMapStyle(value);
    if (key === 'mapMode') setMapMode(value);
    if (key === 'vectorTheme') setVectorTheme(value);
    if (key === 'autoRotate') setAutoRotate(value);
    if (key === 'tickerSpeed') setTickerSpeed(value);
    if (key === 'minSeverity') setMinSeverity(value);
    if (key === 'savedViewMode') setSavedViewMode(value);
    if (key === 'savedSortBy') setSavedSortBy(value);

    if (currentUser?.email) {
      fetch('/api/account/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ [key]: value })
      })
        .then((r) => {
          if (r.ok) {
            setPrefSyncMsg('Synced to cloud');
            setTimeout(() => setPrefSyncMsg(''), 1800);
          }
        })
        .catch(() => {});
    }
  };

  const handleRemoveBookmark = async (eventId) => {
    const cleanTarget = String(eventId || '').replace(/^event-/, '');
    setBookmarks((prev) => prev.filter((b) => String(b.eventId || b.id).replace(/^event-/, '') !== cleanTarget));
    try {
      const localRaw = localStorage.getItem('sovdash_bookmarks');
      const localList = localRaw ? JSON.parse(localRaw) : [];
      const updated = (Array.isArray(localList) ? localList : []).filter(
        (b) => String(b.eventId || b.id).replace(/^event-/, '') !== cleanTarget
      );
      localStorage.setItem('sovdash_bookmarks', JSON.stringify(updated));
    } catch {}
    if (currentUser?.email) {
      await fetch(`/api/bookmarks?eventId=${encodeURIComponent(cleanTarget)}`, { method: 'DELETE' }).catch(() => {});
    }
    window.dispatchEvent(new Event('sovereign_bookmarks_changed'));
  };

  const handleRedeemLicense = async (e) => {
    e.preventDefault();
    setLicenseLoading(true);
    setLicenseStatus(null);
    try {
      const res = await fetch('/api/billing/verify-license', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: currentUser?.email || licenseEmail,
          licenseKey: licenseInput
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'License verification failed.');
      setLicenseStatus({ type: 'success', text: `Activated ${(data.tier || 'PRO').toUpperCase()} Tier (${data.licenseKey})` });
      if (data.user && onAuthSuccess) {
        onAuthSuccess(data.user);
      }
      window.dispatchEvent(new Event('sovereign_session_refresh'));
      await loadSessionInfo();
    } catch (err) {
      setLicenseStatus({ type: 'error', text: err.message });
    } finally {
      setLicenseLoading(false);
    }
  };

  const handleImpersonate = async (tier) => {
    setSimBusy(true);
    setSimFeedback(null);
    try {
      const res = await fetch('/api/admin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ tier })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Simulation failed.');
      setSimFeedback({ type: 'success', text: json.message });
      window.dispatchEvent(new Event('sovereign_session_refresh'));
      await loadSessionInfo();
      await loadBookmarks();
    } catch (e) {
      setSimFeedback({ type: 'error', text: e.message });
    } finally {
      setSimBusy(false);
    }
  };

  const handleResetSimQuotas = async () => {
    setSimBusy(true);
    setSimFeedback(null);
    try {
      const res = await fetch('/api/admin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'reset_sim_quotas' })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Reset failed.');
      setSimFeedback({ type: 'success', text: json.message });
      await loadSessionInfo();
    } catch (e) {
      setSimFeedback({ type: 'error', text: e.message });
    } finally {
      setSimBusy(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setErrorSuggestions('File size exceeds the 4.5MB security limit.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setSuggestionScreenshot(reader.result);
    reader.onerror = () => setErrorSuggestions('Failed to parse selected image file.');
    reader.readAsDataURL(file);
  };

  const handleSuggestionSubmit = async (e) => {
    e.preventDefault();
    setLoadingSuggestions(true);
    setErrorSuggestions(null);
    setSuccessSuggestions(false);
    try {
      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: suggestionType,
          subject: suggestionSubject,
          details: suggestionDetails,
          targetId: suggestionTargetId,
          operatorEmail: currentUser?.email || guestEmail.trim() || 'unknown@sovereign.net',
          operatorName: currentUser?.fullName || guestName.trim() || 'Anonymous Operator',
          screenshot: suggestionScreenshot
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to transmit suggestion report.');
      setSuccessSuggestions(true);
    } catch (err) {
      setErrorSuggestions(err.message);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const startWizard = (type) => {
    setWizardType(type);
    setWizardStep(1);
    setPwAuthMode('email');
    setAuthPassword('');
    setPwCode('');
    setPwCodeMeta(null);
    setError(null);
    setSuccess(false);
    if (type === 'name') setNewName(currentUser?.fullName || '');
    if (type === 'email') setNewEmail(currentUser?.email || '');
    if (type === 'password') {
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const handleRequestPwCode = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/password-code', {
        method: 'POST',
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send confirmation code.');
      setPwCodeMeta(data);
      setWizardStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: currentUser.email, password: authPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication check failed: invalid password.');
      setWizardStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCommitChange = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    if (wizardType === 'password') {
      if (pwAuthMode === 'email' && !pwCode.trim()) {
        setError('Please enter the 6-digit confirmation code sent to your email.');
        setLoading(false);
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New passwords do not match.');
        setLoading(false);
        return;
      }
      if (newPassword.length < 6) {
        setError('Password must be at least 6 characters long.');
        setLoading(false);
        return;
      }
    }
    try {
      const payload = { userId: currentUser.id };
      if (wizardType === 'password' && pwAuthMode === 'email') {
        payload.verificationCode = pwCode.trim();
      } else {
        payload.currentPassword = authPassword;
      }
      if (wizardType === 'name') payload.fullName = newName;
      if (wizardType === 'email') payload.email = newEmail;
      if (wizardType === 'password') payload.newPassword = newPassword;

      const res = await fetch('/api/auth/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save changes.');

      setSuccess(true);
      setSuccessMsg(
        wizardType === 'name'
          ? 'Name updated successfully'
          : wizardType === 'email'
            ? 'Email updated successfully'
            : 'Password updated successfully'
      );
      onAuthSuccess(data.user);
      setTimeout(() => {
        setWizardType('');
        setSuccess(false);
      }, 1400);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const tier = currentUser?.impersonatingTier || sessionData?.tier || (currentUser?.role === 'admin' ? 'enterprise' : currentUser?.tier || 'explorer');
  const ent = sessionData?.entitlements || null;
  const quotas = sessionData?.quotas || {};
  const isRealAdmin = Boolean(sessionData?.isRealAdmin || currentUser?.isRealAdmin || (currentUser?.role === 'admin' && !currentUser?.impersonatingTier));
  const impersonatingTier = sessionData?.impersonatingTier || null;
  const isLightTheme = uiTheme === 'light';
  const amberInk = isLightTheme ? '#b45309' : '#fbbf24';
  const emeraldInk = isLightTheme ? '#047857' : '#34d399';
  const emeraldBannerInk = isLightTheme ? '#065f46' : '#6ee7b7';
  const tierColor = ent?.badgeColor || (tier === 'enterprise' ? '#c084fc' : tier === 'team' ? '#34d399' : tier === 'pro' ? '#00f0ff' : '#94a3b8');

  const navBtnStyle = (id) => {
    const active = activeTab === id;
    return {
      width: '100%',
      background: active ? 'rgba(0, 240, 255, 0.1)' : 'transparent',
      border: active ? '1px solid rgba(0, 240, 255, 0.3)' : '1px solid transparent',
      color: active ? 'var(--sov-accent)' : 'var(--sov-muted)',
      borderRadius: '7px',
      padding: '8px 11px',
      fontSize: '11px',
      fontWeight: 700,
      cursor: 'pointer',
      textAlign: 'left',
      letterSpacing: '0.04em',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px',
      transition: 'all 0.18s'
    };
  };

  return (
    <div
      onClick={onClose}
      className="account-modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10055,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--sov-backdrop)',
        backdropFilter: 'blur(16px)',
        padding: '12px'
      }}
    >
      <div
        className="account-modal-shell"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '960px',
          height: 'min(690px, calc(100dvh - 20px))',
          background: 'var(--sov-panel-bg)',
          border: '1px solid var(--sov-border)',
          borderRadius: '16px',
          boxShadow: '0 24px 68px rgba(0, 0, 0, 0.55)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* Top Command Header */}
        <div
          className="account-modal-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid var(--sov-border)',
            background: 'var(--sov-card-bg)',
            gap: '10px',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
            <div
              className="account-modal-avatar"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '9px',
                border: `1px solid ${tierColor}66`,
                background: `${tierColor}1a`,
                color: tierColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '13px',
                flexShrink: 0
              }}
            >
              {currentUser ? (currentUser.fullName || currentUser.email || 'S').charAt(0).toUpperCase() : <Shield size={15} />}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'nowrap', minWidth: 0 }}>
                <h2 className="account-modal-title" style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--sov-text)', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  Sovereign Account &amp; Archive
                </h2>
                <span
                  style={{
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: `${tierColor}1a`,
                    border: `1px solid ${tierColor}55`,
                    color: tierColor,
                    fontSize: '9px',
                    fontWeight: 800,
                    fontFamily: 'var(--font-jetbrains-fallback)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {impersonatingTier ? `SIM: ${(ent?.shortLabel || tier).toUpperCase()}` : (ent?.shortLabel || tier).toUpperCase()}
                </span>
              </div>
              <div style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {currentUser?.email
                  ? `${currentUser.email} · Synced across sovdash.com`
                  : 'Guest Session · Sign in to sync bookmarks & plans'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Account Center"
            style={{
              background: 'transparent',
              border: '1px solid var(--sov-border)',
              color: 'var(--sov-muted)',
              cursor: 'pointer',
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Main 2-Column Workspace */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }} className="settings-body">
          {/* Grouped Left Sidebar */}
          <aside
            className="settings-sidebar"
            style={{
              width: '216px',
              borderRight: '1px solid var(--sov-border)',
              background: isLightTheme ? '#f1f5f9' : 'rgba(2, 6, 23, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '14px 10px',
              overflowY: 'auto',
              flexShrink: 0
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div className="sidebar-group-label" style={{ fontSize: '9px', fontWeight: 800, color: 'var(--sov-muted)', letterSpacing: '0.12em', padding: '0 8px 4px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  ACCOUNT
                </div>
                {currentUser && (
                  <>
                    <button type="button" onClick={() => { setActiveTab('overview'); setWizardType(''); }} style={navBtnStyle('overview')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><LayoutDashboard size={13} /> Overview &amp; Plan</span>
                    </button>
                    <button type="button" onClick={() => { setActiveTab('profile'); setWizardType(''); }} style={navBtnStyle('profile')}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><User size={13} /> Profile &amp; Security</span>
                    </button>
                  </>
                )}
                <button type="button" onClick={() => { setActiveTab('system'); setWizardType(''); }} style={navBtnStyle('system')}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Settings size={13} /> Preferences</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div className="sidebar-group-label" style={{ fontSize: '9px', fontWeight: 800, color: 'var(--sov-muted)', letterSpacing: '0.12em', padding: '0 8px 4px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  LIBRARY &amp; BILLING
                </div>
                <button type="button" onClick={() => { setActiveTab('bookmarks'); setWizardType(''); }} style={navBtnStyle('bookmarks')}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Bookmark size={13} /> Saved Archive</span>
                  <span style={{ fontSize: '9.5px', background: 'rgba(0,240,255,0.16)', color: 'var(--sov-accent)', padding: '1px 6px', borderRadius: '999px' }}>
                    {bookmarks.length}
                  </span>
                </button>
                <button type="button" onClick={() => { setActiveTab('billing'); setWizardType(''); }} style={navBtnStyle('billing')}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><CreditCard size={13} /> Billing &amp; Licenses</span>
                </button>
                <button type="button" onClick={() => { setActiveTab('suggestions'); setWizardType(''); }} style={navBtnStyle('suggestions')}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><MessageSquare size={13} /> Feedback</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div className="sidebar-group-label" style={{ fontSize: '9px', fontWeight: 800, color: 'var(--sov-muted)', letterSpacing: '0.12em', padding: '0 8px 4px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  WORKSPACE
                </div>
                <Link
                  href="/team"
                  onClick={onClose}
                  style={{ ...navBtnStyle('__link'), textDecoration: 'none', color: emeraldInk }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Users size={13} /> Team &amp; MCP Hub</span>
                  {tier === 'team' || tier === 'enterprise' ? (
                    <ExternalLink size={11} />
                  ) : (
                    <span style={{ fontSize: '8.5px', fontWeight: 800, padding: '1px 5px', borderRadius: '4px', border: `1px solid ${emeraldInk}55`, color: emeraldInk }}>TEAM</span>
                  )}
                </Link>
              </div>

              {isRealAdmin && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div className="sidebar-group-label" style={{ fontSize: '9px', fontWeight: 800, color: amberInk, letterSpacing: '0.12em', padding: '0 8px 4px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                    ADMIN
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenAdminCms) {
                        onOpenAdminCms('dashboard');
                      } else if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('sovereign_open_admin_cms', { detail: { tab: 'dashboard' } }));
                        onClose();
                      }
                    }}
                    style={{
                      ...navBtnStyle('__admin_dash'),
                      color: amberInk
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><LayoutDashboard size={13} /> Admin Dashboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenAdminCms) {
                        onOpenAdminCms('sitekit');
                      } else if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('sovereign_open_admin_cms', { detail: { tab: 'sitekit' } }));
                        onClose();
                      }
                    }}
                    style={{
                      ...navBtnStyle('__admin_sitekit'),
                      color: amberInk
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><BarChart3 size={13} /> Site Kit &amp; Analytics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setActiveTab('simulate'); setWizardType(''); }}
                    style={{
                      ...navBtnStyle('simulate'),
                      border: activeTab === 'simulate' || impersonatingTier ? `1px solid ${isLightTheme ? 'rgba(180,83,9,0.45)' : 'rgba(245,158,11,0.5)'}` : '1px solid transparent',
                      background: activeTab === 'simulate' || impersonatingTier ? (isLightTheme ? 'rgba(217,119,6,0.12)' : 'rgba(245,158,11,0.12)') : 'transparent',
                      color: amberInk
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Eye size={13} /> View As Tier</span>
                    {impersonatingTier && <span style={{ fontSize: '8.5px', fontWeight: 800 }}>ON</span>}
                  </button>
                </div>
              )}
            </div>

            <div className="sidebar-footer-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '12px', borderTop: '1px solid var(--sov-border)' }}>
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => { handleLogout(); onClose(); }}
                  className="logout-btn"
                  style={{
                    width: '100%',
                    background: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.28)',
                    color: '#f87171',
                    borderRadius: '7px',
                    padding: '8px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '7px'
                  }}
                >
                  <LogOut size={13} />
                  <span className="logout-text">Sign Out All Sites</span>
                </button>
              ) : (
                onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    style={{
                      width: '100%',
                      background: 'var(--sov-accent)',
                      border: 'none',
                      color: '#020617',
                      borderRadius: '7px',
                      padding: '9px 12px',
                      fontSize: '11px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    Sign In / Register
                  </button>
                )
              )}
            </div>
          </aside>

          {/* Right Panel */}
          <div style={{ flex: 1, padding: '22px 24px', overflowY: 'auto' }} className="settings-content">
            {/* CREDENTIAL WIZARD OVERLAY */}
            {wizardType ? (
              <div style={{ maxWidth: '480px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <button type="button" onClick={() => setWizardType('')} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-muted)', borderRadius: '5px', padding: '4px 9px', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}>
                    ← Back
                  </button>
                  <span style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--sov-accent)', textTransform: 'uppercase' }}>
                    Update {wizardType}
                  </span>
                </div>

                {error && (
                  <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: '7px', padding: '10px 12px', color: '#fda4af', fontSize: '11.5px', marginBottom: '14px', display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <ShieldAlert size={14} /> <span>{error}</span>
                  </div>
                )}

                {success ? (
                  <div style={{ padding: '24px', textAlign: 'center', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '9px', color: emeraldInk, fontSize: '12.5px', fontWeight: 700 }}>
                    <Check size={24} style={{ marginBottom: '6px' }} />
                    <div>{successMsg}</div>
                  </div>
                ) : wizardType === 'password' && pwAuthMode === 'email' ? (
                  wizardStep === 1 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
                        We&apos;ll send a 6-digit confirmation code to <strong style={{ color: 'var(--sov-text)' }}>{currentUser?.email}</strong> to verify it&apos;s you before setting a new password.
                      </p>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleRequestPwCode}
                        style={{ background: 'var(--sov-accent)', color: '#020617', border: 'none', borderRadius: '7px', padding: '10px 14px', fontSize: '12px', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px' }}
                      >
                        <Mail size={14} />
                        <span>{loading ? 'Sending Code...' : 'Send Confirmation Code to Email'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setPwAuthMode('password'); setWizardStep(1); setError(null); }}
                        style={{ background: 'transparent', border: 'none', color: 'var(--sov-muted)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', alignSelf: 'flex-start', padding: 0, textDecoration: 'underline' }}
                      >
                        Or confirm with your current password instead
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCommitChange} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', fontSize: '11.5px', color: emeraldBannerInk, lineHeight: 1.5 }}>
                        {pwCodeMeta?.sent
                          ? `Confirmation code sent to ${pwCodeMeta.maskedEmail}. Check your inbox (expires in ${pwCodeMeta.expiresInMinutes || 15} min).`
                          : `Confirmation code prepared for ${pwCodeMeta?.maskedEmail || currentUser?.email}.${pwCodeMeta?.devCode ? ` Local verification code: ${pwCodeMeta.devCode}` : ''}`}
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6-digit email confirmation code"
                        value={pwCode}
                        onChange={(e) => setPwCode(e.target.value)}
                        required
                        autoFocus
                        style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '13px', fontFamily: 'var(--font-jetbrains-fallback)', letterSpacing: '0.18em' }}
                      />
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        placeholder="New password (min 6 characters)"
                        style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '12.5px' }}
                      />
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        placeholder="Confirm new password"
                        style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '12.5px' }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button type="button" disabled={loading} onClick={handleRequestPwCode} style={{ background: 'transparent', border: 'none', color: 'var(--sov-accent)', fontSize: '11px', fontWeight: 700, cursor: 'pointer', padding: 0 }}>
                          Resend confirmation code
                        </button>
                        <button type="submit" disabled={loading} style={{ background: '#10b981', color: '#020617', border: 'none', borderRadius: '7px', padding: '9px 16px', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer' }}>
                          {loading ? 'Updating...' : 'Update Password'}
                        </button>
                      </div>
                    </form>
                  )
                ) : wizardStep === 1 ? (
                  <form onSubmit={handleVerifyPassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--sov-muted)' }}>Confirm your current password to continue.</p>
                    <input
                      type="password"
                      placeholder="Current password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      required
                      autoFocus
                      style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '12.5px' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      {wizardType === 'password' && (
                        <button type="button" onClick={() => { setPwAuthMode('email'); setError(null); }} style={{ background: 'transparent', border: 'none', color: 'var(--sov-accent)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                          Use email code instead
                        </button>
                      )}
                      <button type="submit" disabled={loading} style={{ background: 'var(--sov-accent)', color: '#020617', border: 'none', borderRadius: '7px', padding: '9px 16px', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', marginLeft: 'auto' }}>
                        {loading ? 'Verifying...' : 'Continue →'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleCommitChange} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {wizardType === 'name' && (
                      <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} required autoFocus placeholder="Full name" style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '12.5px' }} />
                    )}
                    {wizardType === 'email' && (
                      <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required autoFocus placeholder="New email" style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '12.5px' }} />
                    )}
                    {wizardType === 'password' && (
                      <>
                        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required autoFocus placeholder="New password (min 6 chars)" style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '12.5px' }} />
                        <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required placeholder="Confirm new password" style={{ width: '100%', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '7px', padding: '9px 12px', color: 'var(--sov-text)', fontSize: '12.5px' }} />
                      </>
                    )}
                    <button type="submit" disabled={loading} style={{ background: '#10b981', color: '#020617', border: 'none', borderRadius: '7px', padding: '9px', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer' }}>
                      {loading ? 'Saving...' : 'Save Changes'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <>
                {/* TAB 1: OVERVIEW & PLAN */}
                {activeTab === 'overview' && currentUser && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div style={{ padding: '16px 18px', borderRadius: '12px', background: `linear-gradient(135deg, ${tierColor}14, var(--sov-card-bg) 60%)`, border: `1px solid ${tierColor}44`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <div>
                        <div style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', color: tierColor, fontFamily: 'var(--font-jetbrains-fallback)' }}>
                          {impersonatingTier ? 'ACTIVE SANDBOX SIMULATION' : 'ACTIVE ACCOUNT PLAN'}
                        </div>
                        <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--sov-text)', marginTop: '3px' }}>
                          {ent?.label || 'Explorer'}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', marginTop: '3px' }}>
                          {ent?.licenseScope || 'Personal exploration'} · Signal window: <strong>{ent?.maxSignalWindow || '21d'}</strong>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setActiveTab('billing')}
                          style={{ padding: '8px 12px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Manage Licenses
                        </button>
                        {tier !== 'enterprise' && (
                          <a
                            href={tier === 'pro' ? 'https://sovdash.com/pricing.html#team' : 'https://sovdash.com/pricing.html#pro'}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ padding: '8px 13px', borderRadius: '7px', background: tier === 'pro' ? '#10b981' : 'var(--sov-accent)', color: '#020617', fontSize: '11px', fontWeight: 800, textDecoration: 'none' }}
                          >
                            {tier === 'pro' ? 'Upgrade to Team & API ↗' : 'Upgrade to Pro Solo ↗'}
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Live Quotas Grid */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                          MONTHLY QUOTAS &amp; STORAGE
                        </span>
                        {quotas.resetDate && (
                          <span style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                            Resets {String(quotas.resetDate).slice(0, 10)} UTC
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
                        <QuotaMeter label="Ask SovDash AI Queries" used={quotas.aiQueries || 0} limit={quotas.aiLimit} accent="#00f0ff" note={tier === 'team' ? 'Pooled across 5+ seats' : 'Citation-locked RAG'} />
                        <QuotaMeter label="Saved Archive Signals" used={quotas.bookmarksCount ?? bookmarks.length} limit={quotas.bookmarksLimit} accent="#38bdf8" note={ent?.bookmarkFoldersEnabled ? 'Folders, tags & notes active' : 'Upgrade for folders & exports'} />
                        <QuotaMeter label="Automated Watchlists" used={quotas.watchlistsCount || 0} limit={quotas.watchlistsLimit} accent="#f59e0b" note={ent?.webhooksEnabled ? 'Email + Slack/Teams/Zapier' : tier === 'pro' ? 'Email alerts only' : 'Dry-run tester only'} />
                        <QuotaMeter label="REST / GeoJSON / MCP" used={quotas.apiCalls || 0} limit={quotas.apiLimit} accent="#34d399" note={ent?.mcpEnabled ? '25,000 req/mo + MCP live' : 'Unlocks on Team & API'} />
                      </div>
                    </div>

                    {/* Subtle Research-Backed Next-Step PLG Card */}
                    {tier === 'explorer' && (
                      <div style={{ padding: '14px 16px', borderRadius: '10px', background: 'rgba(0,240,255,0.06)', border: '1px solid rgba(0,240,255,0.28)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                        <div style={{ maxWidth: '470px' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '10.5px', fontWeight: 800, color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                            <Sparkles size={12} /> BUILT FOR SOLO ANALYSTS — PRO ANALYST ($23/MO BILLED ANNUALLY)
                          </div>
                          <p style={{ margin: '5px 0 0', fontSize: '12px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>
                            Expand from 10 to <strong>250 citation-verified Ask SovDash AI queries/mo</strong>, unlock the <strong>90-day S1–S5 live archive</strong>, <strong>5 automated email watchlists</strong>, and <strong>500 saved signals with folders, notes &amp; CSV/JSON exports</strong>.
                          </p>
                        </div>
                        <a
                          href="https://sovdash.com/checkout.html?plan=pro&period=yearly"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ padding: '9px 14px', borderRadius: '8px', background: 'var(--sov-accent)', color: '#020617', fontSize: '11px', fontWeight: 800, textDecoration: 'none', whiteSpace: 'nowrap' }}
                        >
                          Upgrade Solo ($23/mo yr) ↗
                        </a>
                      </div>
                    )}

                    {tier === 'pro' && (
                      <div style={{ padding: '14px 16px', borderRadius: '10px', background: 'rgba(16,185,129,0.07)', border: '1px solid rgba(52,211,153,0.34)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                        <div style={{ maxWidth: '470px' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '10.5px', fontWeight: 800, color: '#34d399', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                            <Users size={12} /> READY FOR AUTOMATION OR TEAMMATES? — TEAM &amp; API ($103/MO YR)
                          </div>
                          <p style={{ margin: '5px 0 0', fontSize: '12px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>
                            Add <strong>5 shared seats</strong>, <strong>2,000 pooled AI queries</strong>, <strong>Team Document RAG (25 PDFs)</strong>, <strong>25,000 req/mo REST &amp; MCP API</strong>, Slack/Teams/Zapier webhooks, and commercial client-reporting exports.
                          </p>
                        </div>
                        <a
                          href="https://sovdash.com/checkout.html?plan=team&period=yearly&seats=5"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ padding: '9px 14px', borderRadius: '8px', background: '#10b981', color: '#020617', fontSize: '11px', fontWeight: 800, textDecoration: 'none', whiteSpace: 'nowrap' }}
                        >
                          Upgrade Team &amp; API ↗
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: PROFILE & SECURITY */}
                {activeTab === 'profile' && currentUser && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ borderBottom: '1px solid var(--sov-border)', paddingBottom: '10px' }}>
                      <h3 style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--sov-text)', textTransform: 'uppercase', margin: 0 }}>
                        Profile &amp; Security
                      </h3>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 15px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '9px' }}>
                        <div>
                          <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)', fontWeight: 700 }}>FULL NAME</div>
                          <div style={{ fontSize: '13px', color: 'var(--sov-text)', fontWeight: 700, marginTop: '2px' }}>{currentUser.fullName}</div>
                        </div>
                        <button type="button" onClick={() => startWizard('name')} style={{ background: 'transparent', border: '1px solid var(--sov-accent)', color: 'var(--sov-accent)', borderRadius: '6px', padding: '6px 11px', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}>
                          Edit Name
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 15px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '9px' }}>
                        <div>
                          <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)', fontWeight: 700 }}>REGISTERED EMAIL</div>
                          <div style={{ fontSize: '13px', color: 'var(--sov-text)', fontWeight: 700, marginTop: '2px' }}>{currentUser.email}</div>
                        </div>
                        <button type="button" onClick={() => startWizard('email')} style={{ background: 'transparent', border: '1px solid var(--sov-accent)', color: 'var(--sov-accent)', borderRadius: '6px', padding: '6px 11px', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}>
                          Change Email
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 15px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '9px' }}>
                        <div>
                          <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)', fontWeight: 700 }}>PASSWORD</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', marginTop: '2px' }}>Update your password via email confirmation code</div>
                        </div>
                        <button type="button" onClick={() => startWizard('password')} style={{ background: 'var(--sov-accent)', color: '#020617', border: 'none', borderRadius: '6px', padding: '7px 12px', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}>
                          Change Password
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: CLOUD-SYNCED PREFERENCES */}
                {activeTab === 'system' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <div style={{ borderBottom: '1px solid var(--sov-border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <h3 style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--sov-text)', textTransform: 'uppercase', margin: '0 0 3px 0' }}>
                          Workspace &amp; Map Preferences
                        </h3>
                        <p style={{ fontSize: '11px', color: 'var(--sov-muted)', margin: 0 }}>
                          {currentUser ? 'Automatically cloud-synced across devices.' : 'Saved locally in this browser.'}
                        </p>
                      </div>
                      {prefSyncMsg && (
                        <span style={{ fontSize: '10.5px', color: '#34d399', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>
                          ✓ {prefSyncMsg}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                      {[
                        {
                          label: 'Interface Theme',
                          sub: 'Dashboard color system',
                          key: 'uiTheme',
                          value: uiTheme,
                          options: [
                            ['obsidian', 'Obsidian Cyan'],
                            ['cambridge', 'Cambridge Navy'],
                            ['emerald', 'Emerald Carbon'],
                            ['light', 'Editorial Light']
                          ]
                        },
                        {
                          label: 'Default Map Engine',
                          sub: 'Startup globe mode',
                          key: 'mapMode',
                          value: mapMode,
                          options: [
                            ['vector3d', '✦ 3D Vector (60fps Fast)'],
                            ['3d', '3D Cesium Globe (HD)'],
                            ['2d', '2D Equal Earth']
                          ]
                        },
                        {
                          label: 'Vector 3D Palette',
                          sub: 'Default theme for 3D Vector',
                          key: 'vectorTheme',
                          value: vectorTheme,
                          options: [
                            ['obsidian', 'Obsidian Cyber'],
                            ['editorial', 'Editorial Paper'],
                            ['blueprint', 'Atlas Blueprint'],
                            ['thermal', 'Thermal Night'],
                            ['emerald', 'Emerald Topo'],
                            ['solaris', 'Solaris Gold']
                          ]
                        },
                        {
                          label: 'Globe Auto-Rotation',
                          sub: 'Ambient earth rotation on load',
                          key: 'autoRotate',
                          value: autoRotate ? 'true' : 'false',
                          parse: (v) => v === 'true',
                          options: [
                            ['true', 'Active (ON)'],
                            ['false', 'Static (OFF)']
                          ]
                        },
                        {
                          label: 'Alert Ticker Speed',
                          sub: 'Bottom headline marquee pace',
                          key: 'tickerSpeed',
                          value: tickerSpeed,
                          options: [
                            ['slow', 'Slow (110s) · Recommended'],
                            ['normal', 'Normal (60s)'],
                            ['fast', 'Fast (30s)']
                          ]
                        },
                        {
                          label: 'Startup Severity Filter',
                          sub: 'Minimum threat severity shown',
                          key: 'minSeverity',
                          value: String(minSeverity),
                          parse: (v) => parseInt(v, 10),
                          options: [
                            ['1', 'Severity 1+ (Show All)'],
                            ['2', 'Severity 2+ (Elevated)'],
                            ['3', 'Severity 3+ (High)'],
                            ['4', 'Severity 4+ (Critical)'],
                            ['5', 'Severity 5 (Emergency)']
                          ]
                        }
                      ].map((row) => (
                        <div key={row.key} style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '11px 13px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '9px' }}>
                          <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--sov-text)' }}>{row.label}</div>
                          <div style={{ fontSize: '10px', color: 'var(--sov-muted)' }}>{row.sub}</div>
                          <select
                            value={row.value}
                            onChange={(e) => handlePreferenceChange(row.key, row.parse ? row.parse(e.target.value) : e.target.value)}
                            style={{ marginTop: '2px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '6px 8px', color: 'var(--sov-text)', fontSize: '11.5px', cursor: 'pointer' }}
                          >
                            {row.options.map(([val, lbl]) => (
                              <option key={val} value={val}>{lbl}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 4: UPGRADED SAVED ARCHIVE */}
                {activeTab === 'bookmarks' && (
                  <SavedArchivePanel
                    bookmarks={bookmarks}
                    loadingBookmarks={loadingBookmarks}
                    currentUser={currentUser}
                    entitlements={ent}
                    savedViewMode={savedViewMode}
                    savedSortBy={savedSortBy}
                    onPersistPreference={handlePreferenceChange}
                    onReloadBookmarks={loadBookmarks}
                    onRemoveBookmark={handleRemoveBookmark}
                    onCloseModal={onClose}
                    onOpenAuth={onOpenAuth}
                  />
                )}

                {/* TAB 5: BILLING, REDEEMED LICENSES & PAYMENT HISTORY */}
                {activeTab === 'billing' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ borderBottom: '1px solid var(--sov-border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <h3 style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--sov-text)', textTransform: 'uppercase', margin: '0 0 3px 0' }}>
                          Billing, Active Plan &amp; License Keys
                        </h3>
                        <p style={{ fontSize: '11px', color: 'var(--sov-muted)', margin: 0 }}>
                          Redeem keys purchased on sovdash.com or inspect your active license history.
                        </p>
                      </div>
                      <a
                        href="https://sovdash.com/pricing.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '7px', background: 'var(--sov-accent)', color: '#020617', fontSize: '10.5px', fontWeight: 800, textDecoration: 'none' }}
                      >
                        <Globe size={12} /> Compare Plans &amp; Upgrade ↗
                      </a>
                    </div>

                    {/* Redeem License Box */}
                    <div style={{ padding: '14px 16px', background: 'rgba(0,240,255,0.04)', border: '1px solid rgba(0,240,255,0.24)', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                        REDEEM LICENSE KEY (SOV-XXXX-XXXX-XXXX)
                      </div>
                      <form onSubmit={handleRedeemLicense} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {!currentUser && (
                          <input
                            type="email"
                            required
                            placeholder="Billing email"
                            value={licenseEmail}
                            onChange={(e) => setLicenseEmail(e.target.value)}
                            style={{ flex: '1 1 180px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-text)', fontSize: '11.5px' }}
                          />
                        )}
                        <input
                          type="text"
                          required
                          placeholder="SOV-XXXX-XXXX-XXXX"
                          value={licenseInput}
                          onChange={(e) => setLicenseInput(e.target.value)}
                          style={{ flex: '1 1 200px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-accent)', fontSize: '12px', fontFamily: 'var(--font-jetbrains-fallback)' }}
                        />
                        <button
                          type="submit"
                          disabled={licenseLoading}
                          style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                        >
                          {licenseLoading ? 'Verifying...' : 'Activate Key'}
                        </button>
                      </form>
                      {licenseStatus && (
                        <div style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: licenseStatus.type === 'success' ? '#34d399' : '#f87171' }}>
                          {licenseStatus.text}
                        </div>
                      )}
                    </div>

                    {/* Redeemed Licenses & Payment Ledger */}
                    <div>
                      <div style={{ fontSize: '10.5px', fontWeight: 800, color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', marginBottom: '8px' }}>
                        REDEEMED LICENSES &amp; PAYMENT HISTORY ({sessionData?.billing?.licenses?.length || 0})
                      </div>
                      {loadingSession ? (
                        <div style={{ fontSize: '12px', color: 'var(--sov-muted)' }}>Loading billing history...</div>
                      ) : !sessionData?.billing?.licenses?.length ? (
                        <div style={{ padding: '18px', borderRadius: '9px', border: '1px dashed var(--sov-border)', textAlign: 'center', fontSize: '12px', color: 'var(--sov-muted)' }}>
                          No paid licenses linked to this email yet. Purchases made on <strong>sovdash.com/checkout.html</strong> automatically appear here.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {sessionData.billing.licenses.map((lic) => (
                            <div key={lic.licenseKey} style={{ padding: '11px 14px', borderRadius: '9px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                              <div>
                                <div style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--sov-text)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                                  {lic.licenseKey} · <span style={{ color: '#34d399' }}>{String(lic.plan || 'pro').toUpperCase()}</span>
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--sov-muted)', marginTop: '2px' }}>
                                  {lic.billingPeriod === 'yearly' ? 'Annual' : 'Monthly'} · {lic.seatLimit || 1} seat{(lic.seatLimit || 1) === 1 ? '' : 's'} · ${((lic.amount || 0) / 100).toFixed(2)} USD
                                </div>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <span style={{ padding: '2px 7px', borderRadius: '999px', background: lic.status === 'active' ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.15)', color: lic.status === 'active' ? '#34d399' : '#f87171', fontSize: '10px', fontWeight: 800, fontFamily: 'var(--font-jetbrains-fallback)' }}>
                                  {String(lic.status || 'active').toUpperCase()}
                                </span>
                                <div style={{ fontSize: '10px', color: 'var(--sov-muted)', marginTop: '3px' }}>
                                  {lic.createdAt ? new Date(lic.createdAt).toLocaleDateString() : ''}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 6: ADMIN TIER IMPERSONATION SANDBOX */}
                {activeTab === 'simulate' && isRealAdmin && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ borderBottom: '1px solid var(--sov-border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <h3 style={{ fontSize: '13.5px', fontWeight: 800, color: amberInk, textTransform: 'uppercase', margin: '0 0 3px 0' }}>
                          Admin Account Tier Simulator (&quot;View As&quot;)
                        </h3>
                        <p style={{ fontSize: '11px', color: 'var(--sov-muted)', margin: 0 }}>
                          Experience real permissions, quota caps, upgrade nudges, and pricing states for every customer tier using isolated sandbox counters.
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          disabled={simBusy}
                          onClick={handleResetSimQuotas}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(56,189,248,0.45)', background: 'rgba(56,189,248,0.1)', color: isLightTheme ? '#0284c7' : '#38bdf8', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          <RotateCcw size={11} /> Reset Sandbox Quotas
                        </button>
                        {impersonatingTier && (
                          <button
                            type="button"
                            disabled={simBusy}
                            onClick={() => handleImpersonate(null)}
                            style={{ padding: '6px 10px', borderRadius: '6px', border: 'none', background: '#10b981', color: '#020617', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}
                          >
                            Exit to Full Admin
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick-Switcher Floating Bar Visibility Toggle */}
                    <div style={{ padding: '11px 14px', borderRadius: '10px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--sov-text)' }}>
                          Bottom Floating &quot;Viewing As&quot; Bar
                        </div>
                        <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', marginTop: '2px' }}>
                          Hide the bottom quick-switcher pill while testing tiers so it never covers map controls or the bottom bar.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={toggleSimBar}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 12px',
                          borderRadius: '7px',
                          border: `1px solid ${hideSimBar ? 'var(--sov-border)' : 'rgba(245,158,11,0.5)'}`,
                          background: hideSimBar ? 'var(--sov-panel-bg)' : 'rgba(245,158,11,0.14)',
                          color: hideSimBar ? 'var(--sov-text)' : amberInk,
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {hideSimBar ? <EyeOff size={13} /> : <Eye size={13} />}
                        <span>{hideSimBar ? 'Hidden (Clean View)' : 'Visible on Screen'}</span>
                      </button>
                    </div>

                    {simFeedback && (
                      <div style={{ padding: '9px 12px', borderRadius: '8px', background: simFeedback.type === 'success' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)', border: `1px solid ${simFeedback.type === 'success' ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'}`, color: simFeedback.type === 'success' ? '#6ee7b7' : '#fda4af', fontSize: '11.5px' }}>
                        {simFeedback.text}
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                      {TIER_SIM_CARDS.map((card) => {
                        const isActive =
                          (impersonatingTier && impersonatingTier === card.id) ||
                          (!impersonatingTier && card.id === 'enterprise');
                        return (
                          <div
                            key={card.id}
                            style={{
                              padding: '14px',
                              borderRadius: '10px',
                              background: isActive ? `${card.accent}14` : 'var(--sov-card-bg)',
                              border: `1px solid ${isActive ? card.accent : 'var(--sov-border)'}`,
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '10px'
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '13.5px', fontWeight: 800, color: card.accent }}>{card.label}</span>
                                <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>{card.price}</span>
                              </div>
                              <p style={{ margin: '6px 0 0', fontSize: '11.5px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>{card.summary}</p>
                            </div>
                            <button
                              type="button"
                              disabled={simBusy || isActive}
                              onClick={() => handleImpersonate(card.id === 'enterprise' ? null : card.id)}
                              style={{
                                padding: '7px 10px',
                                borderRadius: '6px',
                                border: `1px solid ${card.accent}66`,
                                background: isActive ? card.accent : `${card.accent}18`,
                                color: isActive ? '#020617' : card.accent,
                                fontSize: '10.5px',
                                fontWeight: 800,
                                fontFamily: 'var(--font-jetbrains-fallback)',
                                cursor: isActive ? 'default' : 'pointer'
                              }}
                            >
                              {isActive ? '✓ CURRENTLY ACTIVE' : `SIMULATE ${card.label.toUpperCase()}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div style={{ padding: '12px 14px', borderRadius: '9px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '11.5px', color: 'var(--sov-muted)' }}>
                      <span>Because the simulation cookie is shared on `.sovdash.com`, you can also verify pricing CTAs &amp; badges live on sovdash.com while simulating.</span>
                      <a
                        href="https://sovdash.com/pricing.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--sov-accent)', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}
                      >
                        Test on sovdash.com/pricing ↗
                      </a>
                    </div>
                  </div>
                )}

                {/* TAB 7: FEEDBACK & SUGGESTIONS */}
                {activeTab === 'suggestions' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ borderBottom: '1px solid var(--sov-border)', paddingBottom: '8px' }}>
                      <h3 style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--sov-text)', textTransform: 'uppercase', margin: '0 0 3px 0' }}>
                        Feedback &amp; Issue Reports
                      </h3>
                      <p style={{ fontSize: '11px', color: 'var(--sov-muted)', margin: 0 }}>
                        Submit feature ideas, coordinate fixes, or bug reports directly to the Sovereign console.
                      </p>
                    </div>

                    {successSuggestions ? (
                      <div style={{ padding: '26px', textAlign: 'center', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '9px' }}>
                        <Check size={28} style={{ color: '#34d399', marginBottom: '8px' }} />
                        <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)' }}>Thank you for your feedback!</div>
                        <button
                          type="button"
                          onClick={() => {
                            setSuccessSuggestions(false);
                            setSuggestionSubject('');
                            setSuggestionDetails('');
                            setSuggestionTargetId('');
                            setSuggestionScreenshot(null);
                          }}
                          style={{ marginTop: '12px', padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Submit Another
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleSuggestionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
                        {errorSuggestions && (
                          <div style={{ padding: '9px 12px', borderRadius: '7px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#fda4af', fontSize: '11.5px' }}>
                            {errorSuggestions}
                          </div>
                        )}
                        {!currentUser && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            <input type="text" placeholder="Your Name (optional)" value={guestName} onChange={(e) => setGuestName(e.target.value)} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-text)', fontSize: '11.5px' }} />
                            <input type="email" placeholder="Your Email (optional)" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-text)', fontSize: '11.5px' }} />
                          </div>
                        )}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                          <select value={suggestionType} onChange={(e) => setSuggestionType(e.target.value)} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-text)', fontSize: '11.5px' }}>
                            <option value="general">General Suggestion</option>
                            <option value="bug">System Bug Report</option>
                            <option value="map">Map Coordinates Fix</option>
                            <option value="link">Broken Intelligence Link</option>
                          </select>
                          <input type="text" placeholder="Target Signal / Link ID (optional)" value={suggestionTargetId} onChange={(e) => setSuggestionTargetId(e.target.value)} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-text)', fontSize: '11.5px' }} />
                        </div>
                        <input type="text" required placeholder="Subject" value={suggestionSubject} onChange={(e) => setSuggestionSubject(e.target.value)} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-text)', fontSize: '12px' }} />
                        <textarea rows={3} required placeholder="Full details..." value={suggestionDetails} onChange={(e) => setSuggestionDetails(e.target.value)} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '8px 10px', color: 'var(--sov-text)', fontSize: '12px', resize: 'vertical' }} />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <label style={{ padding: '7px 11px', borderRadius: '6px', border: '1px dashed rgba(0,240,255,0.4)', color: 'var(--sov-accent)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>
                            Attach Screenshot
                            <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
                          </label>
                          {suggestionScreenshot && (
                            <button type="button" onClick={() => setSuggestionScreenshot(null)} style={{ background: 'transparent', border: 'none', color: '#f87171', fontSize: '11px', cursor: 'pointer' }}>
                              ✓ Attached (Remove)
                            </button>
                          )}
                        </div>
                        <button type="submit" disabled={loadingSuggestions} style={{ alignSelf: 'flex-start', padding: '9px 16px', borderRadius: '7px', border: 'none', background: 'var(--sov-accent)', color: '#020617', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer' }}>
                          {loadingSuggestions ? 'Transmitting...' : 'Submit Feedback'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <style jsx global>{`
        @media (max-width: 720px) {
          .account-modal-backdrop { padding: 6px !important; }
          .account-modal-shell {
            height: min(720px, calc(100dvh - 12px)) !important;
            border-radius: 13px !important;
          }
          .account-modal-header { padding: 10px 12px !important; }
          .account-modal-avatar { width: 28px !important; height: 28px !important; border-radius: 8px !important; font-size: 12px !important; }
          .account-modal-title { font-size: 12px !important; letter-spacing: 0.04em !important; }
          .settings-body { flex-direction: column !important; }
          .settings-sidebar {
            width: 100% !important;
            border-right: none !important;
            border-bottom: 1px solid var(--sov-border) !important;
            flex-direction: row !important;
            align-items: center !important;
            overflow-x: auto !important;
            overflow-y: hidden !important;
            padding: 7px 10px !important;
            gap: 6px !important;
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
          }
          .settings-sidebar::-webkit-scrollbar { display: none !important; }
          .settings-sidebar > div { flex-direction: row !important; gap: 5px !important; align-items: center !important; flex-shrink: 0 !important; }
          .settings-sidebar > div > div { flex-direction: row !important; gap: 5px !important; }
          .sidebar-footer-wrap { border-top: none !important; padding-top: 0 !important; margin-left: 2px !important; }
          .sidebar-group-label { display: none !important; }
          .settings-sidebar button, .settings-sidebar a { white-space: nowrap !important; width: auto !important; padding: 5px 9px !important; font-size: 10.5px !important; border-radius: 999px !important; }
          .settings-content { padding: 12px 12px 20px !important; }
        }
        @media (max-width: 520px) {
          .settings-content form > div[style*="grid-template-columns"] {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
