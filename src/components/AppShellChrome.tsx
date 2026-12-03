import React, { useEffect, useRef, useState } from 'react';
import {
  AlignJustify,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Cpu,
  FolderOpen,
  Layers,
  Menu,
  Mic,
  Plus,
  RotateCcw,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AccessibilitySettings,
  CourseWorkspace,
  DriveConfig,
  FontPreset,
  FontSizePreset,
  ThemePreset,
} from '../types/abi';

export type AppRoute = '/' | '/study' | '/quiz' | '/plan';

export const NAV_ROUTES: Array<{
  path: AppRoute;
  label: string;
  icon: React.ReactNode;
}> = [
  { path: '/', label: 'Voice & Controls', icon: <Mic size={18} aria-hidden="true" /> },
  { path: '/study', label: 'Course Workspace', icon: <Layers size={18} aria-hidden="true" /> },
  { path: '/quiz', label: 'Illustrated Quiz', icon: <CheckCircle2 size={18} aria-hidden="true" /> },
  { path: '/plan', label: 'Curve & App Sync', icon: <CalendarClock size={18} aria-hidden="true" /> },
];

const ASSET_BASE = import.meta.env.BASE_URL || '/';

/** Official Hey, ABI! Logo Components */
export const AbiLogoIcon: React.FC<{ height?: number }> = ({ height = 38 }) => (
  <img
    src={`${ASSET_BASE}Hey%20ABI%20Logo.png`}
    alt="Hey, ABI logo"
    style={{
      height,
      width: 'auto',
      objectFit: 'contain',
      display: 'block',
      flexShrink: 0,
    }}
  />
);

export const AbiLogoWordmark: React.FC<{ height?: number }> = ({ height = 40 }) => (
  <img
    src={`${ASSET_BASE}Hey%20ABI%20Logo%20and%20Title.png`}
    alt="Hey, ABI — Assistive-Based Intelligence"
    style={{
      height,
      width: 'auto',
      display: 'block',
      objectFit: 'contain',
      flexShrink: 0,
    }}
  />
);

interface AppShellChromeProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  courses: CourseWorkspace[];
  activeCourseId: string;
  onSelectCourse: (id: string) => void;
  onAddCourse: (name: string, code: string) => void;
  settings: AccessibilitySettings;
  onChangeSettings: (next: AccessibilitySettings) => void;
  onResetSettings: () => void;
  engineLabel: string;
  isLiveAi: boolean;
  isLiveSync: boolean;
  serverHasKey: boolean;
  serverReachable: boolean;
  serverModel: string;
  forceOffline: boolean;
  onToggleForceOffline: (v: boolean) => void;
  ephemeralApiKey: string;
  onChangeEphemeralApiKey: (v: string) => void;
  driveConfig: DriveConfig;
  onChangeDriveConfig: (next: DriveConfig) => void;
  onClearActiveCourse: () => void;
  openAiSyncTick?: number;
}

export const AppShellChrome: React.FC<AppShellChromeProps> = ({
  currentRoute,
  onNavigate,
  courses,
  activeCourseId,
  onSelectCourse,
  onAddCourse,
  settings,
  onChangeSettings,
  onResetSettings,
  engineLabel,
  isLiveAi,
  isLiveSync,
  serverHasKey,
  serverReachable,
  serverModel,
  forceOffline,
  onToggleForceOffline,
  ephemeralApiKey,
  onChangeEphemeralApiKey,
  driveConfig,
  onChangeDriveConfig,
  onClearActiveCourse,
  openAiSyncTick = 0,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [comfortOpen, setComfortOpen] = useState(false);
  const [showConnections, setShowConnections] = useState(false);
  const [addingCourse, setAddingCourse] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const comfortWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openAiSyncTick > 0) {
      setComfortOpen(false);
      setDrawerOpen(true);
      setShowConnections(true);
    }
  }, [openAiSyncTick]);

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];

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

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseName.trim() && !newCourseCode.trim()) return;
    const code = (newCourseCode.trim() || `COURSE ${courses.length + 1}`).toUpperCase();
    const name = newCourseName.trim() || code;
    onAddCourse(name, code);
    setNewCourseCode('');
    setNewCourseName('');
    setAddingCourse(false);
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
              aria-label="Open sliding navbar"
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            <a
              href="/"
              className="brand-link"
              onClick={(e) => handleLinkClick(e, '/')}
              aria-label="Hey, ABI! Home"
            >
              <AbiLogoWordmark height={42} />
            </a>

            <button
              type="button"
              className="course-pill-trigger"
              onClick={() => setDrawerOpen(true)}
              title="Switch isolated course workspace"
              aria-label={`Active course ${activeCourse?.code}. Tap to switch course.`}
            >
              <FolderOpen size={14} aria-hidden="true" />
              <span>{activeCourse?.code}</span>
            </button>
          </div>

          <div className="header-right" ref={comfortWrapRef}>
            {/* One-Tap Quiet Mode Toggle */}
            <button
              type="button"
              className={`icon-btn ${settings.quietMode ? 'active' : ''}`}
              style={{ width: 40, height: 40 }}
              onClick={() =>
                onChangeSettings({ ...settings, quietMode: !settings.quietMode })
              }
              aria-pressed={settings.quietMode}
              aria-label={settings.quietMode ? 'Quiet mode ON — tap to unmute' : 'Turn on Quiet mode'}
              title={settings.quietMode ? 'Quiet Mode: ON' : 'Quiet Mode: OFF'}
            >
              {settings.quietMode ? (
                <VolumeX size={17} aria-hidden="true" />
              ) : (
                <Volume2 size={17} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className={`comfort-trigger-btn ${comfortOpen || settings.calmReadingMode ? 'active' : ''}`}
              onClick={() => setComfortOpen((v) => !v)}
              aria-expanded={comfortOpen}
              aria-label="Display Comfort"
            >
              <Type size={15} aria-hidden="true" />
              <span>Display</span>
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

                <div className="form-field">
                  <label>Theme</label>
                  <div className="seg-control" style={{ width: '100%' }}>
                    {(
                      [
                        { id: 'sunlit', label: 'Sunlit' },
                        { id: 'dark', label: 'Dark' },
                      ] as Array<{ id: ThemePreset; label: string }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        style={{ flex: 1 }}
                        className={`seg-btn ${settings.theme === t.id ? 'active' : ''}`}
                        onClick={() => onChangeSettings({ ...settings, theme: t.id })}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <label>Font Style</label>
                  <div className="seg-control" style={{ width: '100%' }}>
                    {(
                      [
                        { id: 'sans', label: 'Clean' },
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
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <label>Font Size</label>
                  <div className="seg-control" style={{ width: '100%' }}>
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
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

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

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Bell size={14} color="#0F766E" aria-hidden="true" />
                      Gentle Quiz Chime
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEffects && !settings.quietMode}
                      disabled={settings.quietMode}
                      className={`toggle-switch ${settings.soundEffects && !settings.quietMode ? 'on' : ''}`}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          soundEffects: !settings.soundEffects,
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
                  <span>Reset</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Backdrop */}
      <div
        className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      {/* Sliding Navigation Drawer */}
      <aside
        id="abi-slide-drawer"
        className={`slide-drawer ${drawerOpen ? 'open' : ''}`}
        aria-label="Main navigation and course workspaces"
        aria-hidden={!drawerOpen}
      >
        <div className="drawer-top">
          <AbiLogoWordmark height={36} />
          <button
            type="button"
            className="icon-btn"
            style={{ width: 34, height: 34 }}
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Isolated Course Workspaces Switcher */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#475569' }}>
              Course Workspaces
            </span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ padding: '4px 8px', fontSize: 11.5 }}
              onClick={() => setAddingCourse((v) => !v)}
            >
              <Plus size={12} aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>

          {addingCourse && (
            <form onSubmit={handleCreateCourse} style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: 10, borderRadius: 11, background: '#F4F8F8', border: '1px solid #CCFBF1' }}>
              <input
                type="text"
                className="form-input"
                value={newCourseCode}
                onChange={(e) => setNewCourseCode(e.target.value)}
                placeholder="Code (e.g. BIO 101)"
                aria-label="Course code"
              />
              <input
                type="text"
                className="form-input"
                value={newCourseName}
                onChange={(e) => setNewCourseName(e.target.value)}
                placeholder="Course name"
                aria-label="Course name"
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Create Workspace
              </button>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {courses.map((course) => {
              const selected = course.id === activeCourseId;
              return (
                <button
                  key={course.id}
                  type="button"
                  className={`drawer-nav-item ${selected ? 'active' : ''}`}
                  style={{ padding: '9px 12px' }}
                  onClick={() => {
                    onSelectCourse(course.id);
                    setDrawerOpen(false);
                  }}
                >
                  <FolderOpen size={15} aria-hidden="true" />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {course.code}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {course.name}
                    </div>
                  </div>
                  {course.analysis && <span className="term-chip">{course.analysis.chunks.length}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Page Navigation */}
        <div style={{ borderTop: '1px solid #CCFBF1', paddingTop: 12 }}>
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
                </a>
              );
            })}
          </nav>
        </div>

        {/* Engine, Drive & Non-Diagnostic Footer */}
        <div className="drawer-footer">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ justifyContent: 'space-between', width: '100%' }}
            onClick={() => setShowConnections((v) => !v)}
            aria-expanded={showConnections}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Cpu size={14} color="#0F766E" aria-hidden="true" />
              <span>AI &amp; Sync</span>
            </span>
            <span className="term-chip">{engineLabel}</span>
          </button>

          {showConnections && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '4px 2px' }}>
              <div style={{ fontSize: 11.5, color: '#475569', lineHeight: 1.5 }}>
                AI: <strong>{isLiveAi ? `Live (${serverModel})` : 'Local Fallback'}</strong>
                <br />
                Sync: <strong>{isLiveSync ? 'Live Cloud Sync' : 'Local Mirror & Export'}</strong>
                {serverReachable && !serverHasKey && !isLiveAi ? ' · API Ready' : ''}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                <span>Offline Fallback</span>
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
                <label htmlFor="drawer-webhook">Sync Webhook (Canvas / Notion / Drive)</label>
                <input
                  id="drawer-webhook"
                  type="url"
                  className="form-input"
                  value={driveConfig.webhookUrl}
                  onChange={(e) =>
                    onChangeDriveConfig({ ...driveConfig, webhookUrl: e.target.value })
                  }
                  placeholder="https://…"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ width: '100%' }}
            onClick={() => {
              onClearActiveCourse();
              setDrawerOpen(false);
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Clear Current Course</span>
          </button>

          <div style={{ fontSize: 11, color: '#64748B', textAlign: 'center', lineHeight: 1.4 }}>
            Learning support tool only &middot; Non-diagnostic
          </div>
        </div>
      </aside>
    </>
  );
};
