'use client';
import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import LiveMapWrapper from '@/components/LiveMapWrapper';

const AuthModal = dynamic(() => import('@/components/AuthModal'), { ssr: false });
const AccountModal = dynamic(() => import('@/components/AccountModal'), { ssr: false });
const AdminCMS = dynamic(() => import('@/components/AdminCMS'), { ssr: false });

export default function DashboardPage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState('overview');
  const [prefilledSuggestion, setPrefilledSuggestion] = useState(null);
  const [showCmsPanel, setShowCmsPanel] = useState(false);
  const [cmsInitialTab, setCmsInitialTab] = useState('dashboard');

  const openAccountModal = (tab = 'overview', prefill = null) => {
    setPrefilledSuggestion(prefill);
    setAccountModalTab(tab === 'profile' ? 'overview' : tab);
    setShowAccountModal(true);
  };

  const openAdminCms = useCallback((tab = 'dashboard') => {
    setShowAccountModal(false);
    setCmsInitialTab(tab || 'dashboard');
    setShowCmsPanel(true);
  }, []);

  const hydrateSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        if (json?.authenticated && json?.user) {
          const syncedUser = {
            ...json.user,
            isRealAdmin: Boolean(json.isRealAdmin),
            impersonatingTier: json.impersonatingTier || null,
            entitlements: json.entitlements || null
          };
          setCurrentUser(syncedUser);
          try {
            localStorage.setItem('operator_session', JSON.stringify(syncedUser));
            // Apply cloud-synced preferences cleanly on boot
            const p = json.preferences || {};
            if (p.uiTheme) {
              localStorage.setItem('sovdash_ui_theme', p.uiTheme);
              document.documentElement.setAttribute('data-ui-theme', p.uiTheme);
              if (p.uiTheme === 'light') document.documentElement.classList.add('editorial-light');
              else document.documentElement.classList.remove('editorial-light');
            }
            if (p.vectorTheme) localStorage.setItem('sovdash_vector_theme', p.vectorTheme);
            if (p.savedViewMode) localStorage.setItem('operator_pref_savedViewMode', p.savedViewMode);
            if (p.savedSortBy) localStorage.setItem('operator_pref_savedSortBy', p.savedSortBy);
          } catch {}
          return;
        }
        // If server cookie explicitly says not authenticated, clear stale local cache
        setCurrentUser(null);
        try { localStorage.removeItem('operator_session'); } catch {}
        return;
      }
    } catch {}

    // Offline fallback only
    try {
      const storedUser = localStorage.getItem('operator_session');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser && parsedUser.email === 'workwithavip@gmail.com' && parsedUser.role !== 'admin') {
          parsedUser.role = 'admin';
        }
        setCurrentUser(parsedUser);
      }
    } catch {}
  }, []);

  useEffect(() => {
    hydrateSession();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const openAcc = params.get('openAccount');
      if (openAcc) {
        openAccountModal(openAcc);
      }
      if (params.get('openAuth') === '1') {
        setShowAuthModal(true);
      }
    }
    const onRefresh = () => hydrateSession();
    const onOpenAdmin = (e) => {
      openAdminCms(e?.detail?.tab || 'dashboard');
    };
    window.addEventListener('sovereign_session_refresh', onRefresh);
    window.addEventListener('sovereign_open_admin_cms', onOpenAdmin);
    return () => {
      window.removeEventListener('sovereign_session_refresh', onRefresh);
      window.removeEventListener('sovereign_open_admin_cms', onOpenAdmin);
    };
  }, [hydrateSession, openAdminCms]);

  const handleAuthSuccess = (user) => {
    const userObj = { ...user };
    if (userObj.email === 'workwithavip@gmail.com' && userObj.role !== 'admin') {
      userObj.role = 'admin';
    }
    setCurrentUser(userObj);
    try { localStorage.setItem('operator_session', JSON.stringify(userObj)); } catch {}
    window.dispatchEvent(new Event('sovereign_session_refresh'));
  };

  const handleLogout = async () => {
    setCurrentUser(null);
    try { localStorage.removeItem('operator_session'); } catch {}
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    window.dispatchEvent(new Event('sovereign_session_refresh'));
  };

  return (
    <main className="dashboard dashboard-fullbleed" style={{ height: '100vh', width: '100vw', padding: 0, overflow: 'hidden' }}>
      <LiveMapWrapper
        currentUser={currentUser}
        handleLogout={handleLogout}
        showAuthModal={showAuthModal}
        setShowAuthModal={setShowAuthModal}
        handleAuthSuccess={handleAuthSuccess}
        onAvatarClick={openAccountModal}
        onOpenCms={() => openAdminCms('dashboard')}
      />

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {showAccountModal && (
        <AccountModal
          onClose={() => setShowAccountModal(false)}
          currentUser={currentUser}
          onAuthSuccess={handleAuthSuccess}
          handleLogout={handleLogout}
          initialTab={accountModalTab}
          prefilledSuggestion={prefilledSuggestion}
          onOpenAuth={() => { setShowAccountModal(false); setShowAuthModal(true); }}
          onOpenAdminCms={openAdminCms}
        />
      )}

      {showCmsPanel && (currentUser?.isRealAdmin || currentUser?.role === 'admin' || currentUser?.email === 'workwithavip@gmail.com') && (
        <AdminCMS
          currentUser={currentUser}
          initialTab={cmsInitialTab}
          onClose={() => setShowCmsPanel(false)}
        />
      )}
    </main>
  );
}
