import React, { useEffect, useRef, useState } from 'react';
import {
  AlignJustify,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Cpu,
  Layers,
  Menu,
  Mic,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { AccessibilitySettings, FontPreset, FontSizePreset } from '../types/abi';

export type AppRoute = '/' | '/read' | '/quiz' | '/sync' | '/commands';

export const NAV_ROUTES: Array<{
  path: AppRoute;
  label: string;
  icon: React.ReactNode;
}> = [
  { path: '/', label: 'Voice Home', icon: <Mic size={18} aria-hidden="true" /> },
  { path: '/read', label: 'Read & Chunk', icon: <Layers size={18} aria-hidden="true" /> },
  { path: '/quiz', label: 'Quiz', icon: <CheckCircle2 size={18} aria-hidden="true" /> },
  { path: '/sync', label: 'Google Sync', icon: <CalendarCheck2 size={18} aria-hidden="true" /> },
  { path: '/commands', label: 'Commands', icon: <SlidersHorizontal size={18} aria-hidden="true" /> },
];

/** Custom SVG Logo: Calm Soundwave + Spark Mark */
export const AbiLogoSvg: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect width="40" height="40" rx="12" fill="#0F766E" />
    <rect x="9" y="17" width="3.2" height="8" rx="1.6" fill="#CCFBF1" />
    <rect x="14.6" y="12" width="3.2" height="16" rx="1.6" fill="#FFFFFF" />
    <rect x="20.2" y="15" width="3.2" height="11" rx="1.6" fill="#CCFBF1" />
    <path
      d="M29.5 10L30.7 13.3L34 14.5L30.7 15.7L29.5 19L28.3 15.7L25 14.5L28.3 13.3L29.5 10Z"
      fill="#99F6E4"
    />
  </svg>
);

interface AppShellChromeProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  settings: AccessibilitySettings;
  onChangeSettings: (next: AccessibilitySettings) => void;
  onResetSettings: () => void;
  engineLabel: string;
  serverHasKey: boolean;
  serverReachable: boolean;
  serverModel: string;
  forceOffline: boolean;
  onToggleForceOffline: (v: boolean) => void;
  ephemeralApiKey: string;
  onChangeEphemeralApiKey: (v: string) => void;
  connectorUrl: string;
  onChangeConnectorUrl: (v: string) => void;
  onClearSession: () => void;
}

export const AppShellChrome: React.FC<AppShellChromeProps> = ({
  currentRoute,
  onNavigate,
  settings,
  onChangeSettings,
  onResetSettings,
  engineLabel,
  serverHasKey,
  serverReachable,
  serverModel,
  forceOffline,
  onToggleForceOffline,
  ephemeralApiKey,
  onChangeEphemeralApiKey,
  connectorUrl,
  onChangeConnectorUrl,
  onClearSession,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [comfortOpen, setComfortOpen] = useState(false);
  const [showEngine, setShowEngine] = useState(false);
  const comfortWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setComfortOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (comfortWrapRef.current && !comfortWrapRef.current.contains(e.target as Node)) {
        setComfortOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const handleLinkClick = (e: React.MouseEvent, path: AppRoute) => {
    e.preventDefault();
    onNavigate(path);
    setDrawerOpen(false);
  };

  const isRelaxedLine = settings.lineHeight !== 'standard';
  const isWideLetters = settings.letterSpacing !== 'normal';

  return (
    <>
      <a href="#page-main" className="skip-link">
        Skip to content
      </a>

      {/* Minimal Top Header */}
      <header className="top-header">
        <div className="top-header-inner">
          <div className="header-left">
            <button
              type="button"
              className="navicon-btn"
              onClick={() => {
                setComfortOpen(false);
                setDrawerOpen((v) => !v);
              }}
              aria-expanded={drawerOpen}
              aria-controls="abi-slide-drawer"
              aria-label="Open navigation menu"
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            <a
              href="/"
              className="brand-link"
              onClick={(e) => handleLinkClick(e, '/')}
              aria-label="Hey, ABI! Voice Home"
            >
              <AbiLogoSvg size={34} />
              <span className="brand-wordmark">Hey, ABI!</span>
            </a>
          </div>

          <div className="header-right" ref={comfortWrapRef}>
            <button
              type="button"
              className={`comfort-trigger-btn ${comfortOpen || settings.calmReadingMode ? 'active' : ''}`}
              onClick={() => setComfortOpen((v) => !v)}
              aria-expanded={comfortOpen}
              aria-label="Display Comfort settings"
            >
              <Type size={15} aria-hidden="true" />
              <span>Display Comfort</span>
            </button>

            {comfortOpen && (
              <div className="comfort-popover" role="dialog" aria-label="Display Comfort">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14 }}>
                    <Type size={15} color="#0F766E" aria-hidden="true" />
                    <span>Display Comfort</span>
                  </strong>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 30, height: 30 }}
                    onClick={() => setComfortOpen(false)}
                    aria-label="Close Display Comfort"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>

                {/* Font Style Preset */}
                <div className="form-field">
                  <label>Font Style</label>
                  <div className="seg-control" style={{ width: '100%' }} role="group" aria-label="Font style preset">
                    {(
                      [
                        { id: 'sans', label: 'Clean Sans' },
                        { id: 'wide', label: 'Wide' },
                        { id: 'mono', label: 'Mono' },
                      ] as Array<{ id: FontPreset; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        style={{ flex: 1 }}
                        className={`seg-btn ${settings.fontPreset === f.id ? 'active' : ''}`}
                        onClick={() => onChangeSettings({ ...settings, fontPreset: f.id })}
                        aria-pressed={settings.fontPreset === f.id}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size */}
                <div className="form-field">
                  <label>Font Size</label>
                  <div className="seg-control" style={{ width: '100%' }} role="group" aria-label="Font size">
                    {(
                      [
                        { id: 'small', label: 'Small' },
                        { id: 'medium', label: 'Medium' },
                        { id: 'large', label: 'Large' },
                      ] as Array<{ id: FontSizePreset; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        style={{ flex: 1 }}
                        className={`seg-btn ${settings.fontSize === s.id ? 'active' : ''}`}
                        onClick={() => onChangeSettings({ ...settings, fontSize: s.id })}
                        aria-pressed={settings.fontSize === s.id}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Line / Letter Spacing & Calm Reading Mode */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <AlignJustify size={14} color="#0F766E" aria-hidden="true" />
                      Relaxed Line Height
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isRelaxedLine}
                      className={`toggle-switch ${isRelaxedLine ? 'on' : ''}`}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          lineHeight: isRelaxedLine ? 'standard' : 'relaxed',
                        })
                      }
                    >
                      <span className="toggle-knob" />
                    </button>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Type size={14} color="#0F766E" aria-hidden="true" />
                      Wide Letter Spacing
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isWideLetters}
                      className={`toggle-switch ${isWideLetters ? 'on' : ''}`}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          letterSpacing: isWideLetters ? 'normal' : 'wide',
                        })
                      }
                    >
                      <span className="toggle-knob" />
                    </button>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <BookOpen size={14} color="#0F766E" aria-hidden="true" />
                      Calm Reading Mode
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.calmReadingMode}
                      className={`toggle-switch ${settings.calmReadingMode ? 'on' : ''}`}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          calmReadingMode: !settings.calmReadingMode,
                        })
                      }
                    >
                      <span className="toggle-knob" />
                    </button>
                  </label>
                </div>

                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={onResetSettings}
                  style={{ width: '100%' }}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Reset Defaults</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Smooth Backdrop Dismiss */}
      <div
        className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      {/* Sliding Navigation Drawer */}
      <aside
        id="abi-slide-drawer"
        className={`slide-drawer ${drawerOpen ? 'open' : ''}`}
        aria-label="Main navigation"
        aria-hidden={!drawerOpen}
      >
        <div className="drawer-top">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <AbiLogoSvg size={30} />
            <strong style={{ fontSize: 16, color: '#1E293B' }}>Hey, ABI!</strong>
          </div>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 34, height: 34 }}
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <nav className="drawer-nav">
          {NAV_ROUTES.map((item) => {
            const active = currentRoute === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                className={`drawer-nav-item ${active ? 'active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, item.path)}
              >
                {item.icon}
                <span>{item.label}</span>
                <span className="drawer-nav-path">{item.path}</span>
              </a>
            );
          })}
        </nav>

        {/* Quiet Engine & Session Controls */}
        <div className="drawer-footer">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ justifyContent: 'space-between', width: '100%' }}
            onClick={() => setShowEngine((v) => !v)}
            aria-expanded={showEngine}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Cpu size={14} color="#0F766E" aria-hidden="true" />
              <span>AI Engine</span>
            </span>
            <span className="term-chip">{engineLabel}</span>
          </button>

          {showEngine && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 2px' }}>
              <div style={{ fontSize: 12, color: '#475569' }}>
                Backend: <strong>{serverReachable ? 'Connected' : 'Local'}</strong>
                {serverHasKey ? ` · ${serverModel}` : ' · Fallback Ready'}
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span>Offline Demo Mode</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={forceOffline}
                  className={`toggle-switch ${forceOffline ? 'on' : ''}`}
                  onClick={() => onToggleForceOffline(!forceOffline)}
                >
                  <span className="toggle-knob" />
                </button>
              </label>

              <div className="form-field">
                <label htmlFor="drawer-api-key">Session GEMINI_API_KEY</label>
                <input
                  id="drawer-api-key"
                  type="password"
                  className="form-input"
                  value={ephemeralApiKey}
                  onChange={(e) => onChangeEphemeralApiKey(e.target.value)}
                  placeholder="Optional (memory only)"
                />
              </div>

              <div className="form-field">
                <label htmlFor="drawer-webhook">Sync Webhook URL</label>
                <input
                  id="drawer-webhook"
                  type="url"
                  className="form-input"
                  value={connectorUrl}
                  onChange={(e) => onChangeConnectorUrl(e.target.value)}
                  placeholder="https://script.google.com/…"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ width: '100%' }}
            onClick={() => {
              onClearSession();
              setDrawerOpen(false);
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Clear Session</span>
          </button>
        </div>
      </aside>
    </>
  );
};
