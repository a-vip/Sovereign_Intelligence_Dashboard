'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon, Printer } from 'lucide-react';

export default function EditorialThemeToggle() {
  const [isLight, setIsLight] = useState(true);

  useEffect(() => {
    try {
      const uiTheme = localStorage.getItem('sovdash_ui_theme');
      const savedEditorial = localStorage.getItem('sovdash_editorial_theme');
      const resolved = uiTheme || (savedEditorial === 'dark' ? 'obsidian' : 'light');
      const light = resolved === 'light';
      setIsLight(light);
      document.documentElement.setAttribute('data-ui-theme', resolved);
      if (light) {
        document.documentElement.classList.add('editorial-light');
      } else {
        document.documentElement.classList.remove('editorial-light');
      }
    } catch {}
  }, []);

  const toggleTheme = () => {
    const nextLight = !isLight;
    let nextTheme = 'light';
    try {
      if (!nextLight) {
        const lastDark = localStorage.getItem('sovdash_last_dark_theme');
        nextTheme = lastDark && lastDark !== 'light' ? lastDark : 'obsidian';
      }
      localStorage.setItem('sovdash_ui_theme', nextTheme);
      localStorage.setItem('sovdash_editorial_theme', nextLight ? 'light' : 'dark');
      document.documentElement.setAttribute('data-ui-theme', nextTheme);
      if (nextLight) {
        document.documentElement.classList.add('editorial-light');
      } else {
        document.documentElement.classList.remove('editorial-light');
      }
    } catch {}
    setIsLight(nextLight);
  };

  return (
    <div className="no-print" style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: '6px 10px',
          borderRadius: '8px',
          border: '1px solid var(--sov-border)',
          background: 'var(--sov-card-bg)',
          color: 'var(--sov-text)',
          fontSize: '11px',
          fontWeight: 700,
          fontFamily: 'var(--font-jetbrains-fallback)',
          cursor: 'pointer'
        }}
      >
        {isLight ? <Moon size={13} style={{ color: 'var(--sov-accent)' }} /> : <Sun size={13} style={{ color: 'var(--sov-amber)' }} />}
        <span className="editorial-toggle-label">{isLight ? 'Dark' : 'Light'}</span>
      </button>

      <button
        type="button"
        onClick={() => typeof window !== 'undefined' && window.print()}
        className="editorial-btn"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: '6px 10px',
          borderRadius: '8px',
          border: '1px solid var(--sov-border)',
          background: 'var(--sov-card-bg)',
          color: 'var(--sov-text)',
          fontSize: '11px',
          fontWeight: 700,
          fontFamily: 'var(--font-jetbrains-fallback)',
          cursor: 'pointer'
        }}
        title="Print or Save Current Dossier as Academic PDF"
      >
        <Printer size={13} style={{ color: 'var(--sov-muted)' }} />
        <span className="editorial-toggle-label">PDF</span>
      </button>

      <style jsx>{`
        @media (max-width: 480px) {
          .editorial-toggle-label { display: none; }
        }
      `}</style>
    </div>
  );
}
