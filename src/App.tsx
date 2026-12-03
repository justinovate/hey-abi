import React, { useCallback, useEffect, useState } from 'react';
import {
  AccessibilitySettings,
  AttachedFile,
  CommandId,
  CourseWorkspace,
  DriveConfig,
  VoiceCommandConfig,
} from './types/abi';
import { DEFAULT_COMMANDS, DEFAULT_DRIVE_FOLDER_NAME } from './data/commands';
import { analyzeStudyMaterial, BackendHealth, fetchBackendHealth } from './engine/apiClient';
import {
  isProceedIntent,
  isStayIntent,
  isWakeWordOnly,
  matchCommandFromUtterance,
  playGentleChime,
  useSpeechSynthesis,
  useVoiceRecognition,
} from './hooks/useSpeech';
import {
  buildEbbinghausMilestones,
  buildThreeStepMicroActions,
  createEmptyCourseWorkspace,
} from './utils/appSyncHelpers';
import { AppRoute, AppShellChrome } from './components/AppShellChrome';
import { VoiceHomePage } from './pages/VoiceHomePage';
import { CourseStudyPage } from './pages/CourseStudyPage';
import { CourseQuizPage } from './pages/CourseQuizPage';
import { LearningPlanSyncPage } from './pages/LearningPlanSyncPage';

const A11Y_STORAGE_KEY = 'hey_abi_a11y_v4';
const COMMANDS_STORAGE_KEY = 'hey_abi_commands_v4';
const WORKSPACES_STORAGE_KEY = 'hey_abi_workspaces_v1';
const VALID_ROUTES: AppRoute[] = ['/', '/study', '/quiz', '/plan'];

const ROUTE_ALIASES: Record<string, AppRoute> = {
  '/read': '/study',
  '/upload': '/study',
  '/notes': '/study',
  '/sync': '/plan',
  '/schedule': '/plan',
  '/commands': '/',
  '/voice': '/',
};

const BASE_PREFIX = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

function normalizePath(pathname: string, hash = ''): string {
  if (hash && hash.startsWith('#/')) {
    return hash.slice(1).replace(/\/+$/, '') || '/';
  }
  const stripped =
    BASE_PREFIX && pathname.startsWith(BASE_PREFIX)
      ? pathname.slice(BASE_PREFIX.length) || '/'
      : pathname;
  return (stripped.replace(/\/+$/, '') || '/').toLowerCase();
}

export function parseRoute(pathname: string, hash = ''): AppRoute {
  const clean = normalizePath(pathname, hash);
  if (VALID_ROUTES.includes(clean as AppRoute)) return clean as AppRoute;
  if (clean in ROUTE_ALIASES) return ROUTE_ALIASES[clean];
  return '/';
}

function isCommandsRoute(pathname: string, hash = ''): boolean {
  return normalizePath(pathname, hash) === '/commands';
}

const DEFAULT_A11Y: AccessibilitySettings = {
  fontPreset: 'sans',
  fontSize: 'medium',
  lineHeight: 'relaxed',
  letterSpacing: 'normal',
  calmReadingMode: false,
  quietMode: false,
  soundEffects: true,
};

function loadSavedA11y(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return DEFAULT_A11Y;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_A11Y,
      ...parsed,
      fontPreset: ['sans', 'wide', 'mono'].includes(parsed.fontPreset)
        ? parsed.fontPreset
        : DEFAULT_A11Y.fontPreset,
      fontSize: ['small', 'medium', 'large'].includes(parsed.fontSize)
        ? parsed.fontSize
        : DEFAULT_A11Y.fontSize,
    };
  } catch {
    return DEFAULT_A11Y;
  }
}

function loadSavedCommands(): VoiceCommandConfig[] {
  try {
    const raw = localStorage.getItem(COMMANDS_STORAGE_KEY);
    if (!raw) return DEFAULT_COMMANDS;
    const parsed = JSON.parse(raw) as VoiceCommandConfig[];
    if (!Array.isArray(parsed) || parsed.length !== DEFAULT_COMMANDS.length) {
      return DEFAULT_COMMANDS;
    }
    return DEFAULT_COMMANDS.map((def) => {
      const saved = parsed.find((p) => p.id === def.id);
      if (!saved) return def;
      return {
        ...def,
        enabled: typeof saved.enabled === 'boolean' ? saved.enabled : def.enabled,
        triggers:
          Array.isArray(saved.triggers) && saved.triggers.length > 0
            ? saved.triggers
            : def.triggers,
      };
    });
  } catch {
    return DEFAULT_COMMANDS;
  }
}

function loadInitialCourses(): CourseWorkspace[] {
  try {
    const raw = localStorage.getItem(WORKSPACES_STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as CourseWorkspace[];
      if (Array.isArray(saved) && saved.length > 0) {
        return saved.map((c) => ({
          ...createEmptyCourseWorkspace(c.id, c.name, c.code),
          ...c,
        }));
      }
    }
  } catch {
    // ignore
  }
  // Clean empty isolated workspaces — zero preloaded demo text
  return [
    createEmptyCourseWorkspace('course-1', 'Workspace 1', 'COURSE 1'),
    createEmptyCourseWorkspace('course-2', 'Workspace 2', 'COURSE 2'),
  ];
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname, window.location.hash)
  );
  const [openCommandsOnLoad, setOpenCommandsOnLoad] = useState<boolean>(() =>
    isCommandsRoute(window.location.pathname, window.location.hash)
  );
  const [openAiSyncTick, setOpenAiSyncTick] = useState(0);
  const [a11y, setA11y] = useState<AccessibilitySettings>(loadSavedA11y);
  const [commands, setCommands] = useState<VoiceCommandConfig[]>(loadSavedCommands);

  // Isolated course workspaces (zero preloaded study text)
  const [courses, setCourses] = useState<CourseWorkspace[]>(loadInitialCourses);
  const [activeCourseId, setActiveCourseId] = useState<string>(() => loadInitialCourses()[0].id);

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];

  // Engine & Sync config
  const [driveConfig, setDriveConfig] = useState<DriveConfig>({
    folderName: DEFAULT_DRIVE_FOLDER_NAME,
    folderId: '',
    accessToken: '',
    webhookUrl: '',
  });
  const [health, setHealth] = useState<BackendHealth>({
    reachable: false,
    geminiConfigured: false,
    model: 'Deterministic Local Parser',
    driveConfigured: false,
    driveFolderName: DEFAULT_DRIVE_FOLDER_NAME,
  });
  const [forceOffline, setForceOffline] = useState(false);
  const [ephemeralApiKey, setEphemeralApiKey] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  // Two-stage voice assistant state
  const [lastHeard, setLastHeard] = useState('');
  const [isAwake, setIsAwake] = useState(false);
  const [simulatingWake, setSimulatingWake] = useState(false);
  const [abiResponseText, setAbiResponseText] = useState(
    "Hi! I'm ABI. How can I help you study today?"
  );
  const [studyProceedNotice, setStudyProceedNotice] = useState<string | null>(null);
  const [statusText, setStatusText] = useState(`Listening for 'Hey, Abi'...`);
  const [statusTone, setStatusTone] = useState<'idle' | 'active' | 'warn'>('idle');

  const tts = useSpeechSynthesis();

  const updateActiveCourse = useCallback(
    (updater: (prev: CourseWorkspace) => CourseWorkspace) => {
      setCourses((list) =>
        list.map((c) => (c.id === activeCourse.id ? updater(c) : c))
      );
    },
    [activeCourse.id]
  );

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const fullPath = `${BASE_PREFIX}${nextRoute === '/' ? '/' : nextRoute}`;
    if (window.location.pathname !== fullPath) {
      try {
        window.history.pushState({}, '', fullPath);
      } catch {
        window.location.hash = nextRoute;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname, window.location.hash));
      setOpenCommandsOnLoad(isCommandsRoute(window.location.pathname, window.location.hash));
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(a11y));
    } catch {
      // ignore
    }
  }, [a11y]);

  useEffect(() => {
    try {
      localStorage.setItem(COMMANDS_STORAGE_KEY, JSON.stringify(commands));
    } catch {
      // ignore
    }
  }, [commands]);

  useEffect(() => {
    try {
      // Persist isolated workspaces cleanly (strip large binary blobs so mobile localStorage never overflows)
      const light = courses.map((c) => ({
        ...c,
        attachedFile: c.attachedFile
          ? { ...c.attachedFile, base64: undefined, dataUrl: undefined }
          : null,
      }));
      localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(light));
    } catch {
      // ignore storage quota limits
    }
  }, [courses]);

  // Apply Display Comfort variables
  useEffect(() => {
    const root = document.documentElement;
    const fontMap = {
      sans: "'Lexend', 'Atkinson Hyperlegible', system-ui, -apple-system, 'Segoe UI', sans-serif",
      wide: "'Atkinson Hyperlegible', 'Lexend', Verdana, sans-serif",
      mono: "'JetBrains Mono', 'Cascadia Mono', ui-monospace, monospace",
    };
    const sizeMap = { small: '15px', medium: '17.5px', large: '20.5px' };
    const lineMap = { standard: '1.6', relaxed: '1.95', airy: '2.2' };
    const letterMap = {
      normal: a11y.fontPreset === 'wide' ? '0.05em' : '0.01em',
      comfortable: a11y.fontPreset === 'wide' ? '0.08em' : '0.04em',
      wide: a11y.fontPreset === 'wide' ? '0.11em' : '0.075em',
    };
    const wordMap = { sans: '0.02em', wide: '0.15em', mono: '0.02em' };

    root.style.setProperty('--abi-font-family', fontMap[a11y.fontPreset]);
    root.style.setProperty('--abi-font-size', sizeMap[a11y.fontSize]);
    root.style.setProperty('--abi-line-height', lineMap[a11y.lineHeight]);
    root.style.setProperty('--abi-letter-spacing', letterMap[a11y.letterSpacing]);
    root.style.setProperty('--abi-word-spacing', wordMap[a11y.fontPreset]);
  }, [a11y]);

  useEffect(() => {
    fetchBackendHealth().then(setHealth);
  }, []);

  const setStatus = useCallback((text: string, tone: 'idle' | 'active' | 'warn' = 'active') => {
    setStatusText(text);
    setStatusTone(tone);
  }, []);

  const speakIfAudible = useCallback(
    (segments: Array<{ id: string; text: string }>) => {
      if (a11y.quietMode) return;
      if (tts.supported) {
        tts.speakQueue(segments);
      }
    },
    [a11y.quietMode, tts]
  );

  const runCourseAnalysis = useCallback(
    async (overrideText?: string, overrideFile?: AttachedFile | null) => {
      const targetText = typeof overrideText === 'string' ? overrideText : activeCourse.inputText;
      const targetFile = overrideFile !== undefined ? overrideFile : activeCourse.attachedFile;

      if (!targetText.trim() && !targetFile) {
        setStatus(`Ready when you are — upload a study file in ${activeCourse.code} to get started.`, 'active');
        navigate('/study');
        return null;
      }

      setIsBusy(true);
      try {
        const { result, notice } = await analyzeStudyMaterial({
          text: targetText,
          file: targetFile,
          focusAction: 'full',
          forceOffline,
          ephemeralApiKey,
        });

        updateActiveCourse((prev) => ({
          ...prev,
          analysis: result,
          understoodChunks: {},
          quizSelections: {},
          microSteps: buildThreeStepMicroActions(prev.name, result),
          milestones: buildEbbinghausMilestones(result.title),
        }));

        const readyHeadline = 'Your study cards are ready.';
        setStudyProceedNotice(readyHeadline);
        setStatus(`${activeCourse.code} ready · ${result.chunks.length} study cards`, 'active');
        speakIfAudible([
          {
            id: 'chunk-proceed',
            text: 'Your study cards are ready. Would you like to listen now or proceed to the quiz?',
          },
        ]);
        return result;
      } finally {
        setIsBusy(false);
      }
    },
    [activeCourse, forceOffline, ephemeralApiKey, navigate, setStatus, speakIfAudible, updateActiveCourse]
  );

  const switchToNextCourse = useCallback(() => {
    if (courses.length <= 1) return activeCourse;
    const idx = courses.findIndex((c) => c.id === activeCourse.id);
    const next = courses[(idx + 1) % courses.length];
    tts.stop();
    setActiveCourseId(next.id);
    setStatus(`Switched to ${next.code} (${next.name}).`, 'active');
    return next;
  }, [courses, activeCourse, tts, setStatus]);

  const executeCommand = useCallback(
    async (id: CommandId, fromVoice = false) => {
      const cmd = commands.find((c) => c.id === id);
      if (!cmd || !cmd.enabled) {
        setStatus(`"${cmd?.label || id}" is resting in Customize Commands — turn it on anytime!`, 'active');
        return;
      }

      if (id === 'wake_abi') {
        const greeting = "Hi! I'm ABI. How can I help you study today?";
        if (!a11y.quietMode) playGentleChime();
        setIsAwake(true);
        setAbiResponseText(greeting);
        if (!fromVoice) {
          setLastHeard('Hey, Abi');
          setSimulatingWake(true);
          setTimeout(() => setSimulatingWake(false), 2600);
        }
        setStatus(a11y.quietMode ? 'Quiet Mode · One-tap controls ready' : `Listening for 'Hey, Abi'...`, 'active');
        speakIfAudible([
          { id: 'wake-greeting', text: `${greeting} Would you like to proceed to the next step?` },
        ]);
        return;
      }

      if (id === 'switch_course') {
        if (!a11y.quietMode) playGentleChime();
        const next = switchToNextCourse();
        setIsAwake(true);
        setAbiResponseText(`Switched to ${next.code} (${next.name}).`);
        speakIfAudible([{ id: 'switch-course', text: `Switched to ${next.code}.` }]);
        return;
      }

      if (id === 'quiet_mode') {
        const nextQuiet = !a11y.quietMode;
        if (nextQuiet) tts.stop();
        setA11y((prev) => ({ ...prev, quietMode: nextQuiet }));
        setIsAwake(true);
        setAbiResponseText(
          nextQuiet
            ? 'Quiet mode is ON. Audio is muted — use one-tap visual buttons.'
            : 'Quiet mode is OFF. Voice playback is ready.'
        );
        setStatus(nextQuiet ? 'Quiet Mode ON' : 'Quiet Mode OFF', 'active');
        return;
      }

      if (id === 'make_quiz') {
        if (!a11y.quietMode) playGentleChime();
        navigate('/quiz');
        const msg = activeCourse.analysis
          ? `Opened illustrated quiz for ${activeCourse.code}.`
          : `Upload a file in ${activeCourse.code} to build an illustrated quiz.`;
        setStatus(msg, 'active');
        speakIfAudible([{ id: 'make-quiz', text: msg }]);
        return;
      }

      if (id === 'set_reminder') {
        if (!a11y.quietMode) playGentleChime();
        navigate('/plan');
        const msg = `Opened Day 1, 3, 7, and 14 study plan and reminders for ${activeCourse.code}.`;
        setStatus(msg, 'active');
        speakIfAudible([{ id: 'set-rem', text: msg }]);
        return;
      }

      if (id === 'read_aloud') {
        if (a11y.quietMode) {
          setStatus('Quiet Mode is ON — enjoy calm visual reading, or tap the speaker anytime!', 'active');
          return;
        }
        navigate('/study');
        if (!activeCourse.analysis) {
          setStatus(`Ready when you are — upload a study file in ${activeCourse.code} to listen!`, 'active');
          return;
        }
        speakIfAudible(
          activeCourse.analysis.chunks.map((c, idx) => ({
            id: c.id,
            text: `Card ${idx + 1}: ${c.title}. ${c.summary}`,
          }))
        );
        setStudyProceedNotice('Your study cards are ready.');
        setStatus(`Reading ${activeCourse.code} cards aloud.`, 'active');
      }
    },
    [commands, a11y.quietMode, activeCourse, navigate, switchToNextCourse, speakIfAudible, tts, setStatus]
  );

  const handleProceedFromHome = useCallback(() => {
    setIsAwake(false);
    navigate('/study');
  }, [navigate]);

  const handleUtterance = useCallback(
    (utterance: string, fromVoice = false) => {
      setLastHeard(utterance);
      if (isWakeWordOnly(utterance)) {
        void executeCommand('wake_abi', fromVoice);
        return;
      }
      if (isAwake && isProceedIntent(utterance)) {
        handleProceedFromHome();
        return;
      }
      if (isAwake && isStayIntent(utterance)) {
        setIsAwake(false);
        setStatus('Take your time — tap Hey, ABI! whenever you are ready.', 'active');
        return;
      }
      const { command, disabledMatch } = matchCommandFromUtterance(utterance, commands);
      if (disabledMatch) {
        setStatus(`"${disabledMatch.label}" is resting in Customize Commands — turn it on anytime!`, 'active');
        return;
      }
      if (command) {
        void executeCommand(command.id, fromVoice);
      } else {
        setStatus('Got it! Tap Proceed or pick any study step below to keep moving.', 'active');
      }
    },
    [commands, executeCommand, handleProceedFromHome, isAwake, setStatus]
  );

  const voice = useVoiceRecognition((text) => handleUtterance(text, true));

  const handleFileUploaded = async (file: AttachedFile) => {
    tts.stop();
    const nextText = file.extractedText?.trim() || '';
    updateActiveCourse((prev) => ({
      ...prev,
      attachedFile: file,
      inputText: nextText || prev.inputText,
    }));
    await runCourseAnalysis(nextText, file);
  };

  const handleAddCourse = (name: string, code: string) => {
    const created = createEmptyCourseWorkspace(`course-${Date.now()}`, name, code);
    setCourses((prev) => [...prev, created]);
    setActiveCourseId(created.id);
    setStatus(`Created isolated workspace ${code}.`, 'active');
  };

  const handleClearActiveCourse = () => {
    tts.stop();
    updateActiveCourse((prev) => createEmptyCourseWorkspace(prev.id, prev.name, prev.code));
    setStatus(`Cleared ${activeCourse.code} workspace.`, 'idle');
  };

  const isLiveAi = !forceOffline && (health.geminiConfigured || Boolean(ephemeralApiKey.trim()));
  const isLiveSync =
    health.driveConfigured ||
    Boolean(driveConfig.accessToken.trim() || driveConfig.webhookUrl.trim());
  const engineLabel = isLiveAi ? 'Live AI' : 'Local Fallback';

  return (
    <div className="app-shell" data-quiet-mode={a11y.quietMode ? 'true' : 'false'}>
      <AppShellChrome
        currentRoute={route}
        onNavigate={navigate}
        courses={courses}
        activeCourseId={activeCourse.id}
        onSelectCourse={(id) => {
          tts.stop();
          setActiveCourseId(id);
        }}
        onAddCourse={handleAddCourse}
        settings={a11y}
        onChangeSettings={(next) => {
          if (next.quietMode && !a11y.quietMode) tts.stop();
          setA11y(next);
        }}
        onResetSettings={() => setA11y(DEFAULT_A11Y)}
        engineLabel={engineLabel}
        isLiveAi={isLiveAi}
        isLiveSync={isLiveSync}
        serverHasKey={health.geminiConfigured}
        serverReachable={health.reachable}
        serverModel={health.model}
        forceOffline={forceOffline}
        onToggleForceOffline={setForceOffline}
        ephemeralApiKey={ephemeralApiKey}
        onChangeEphemeralApiKey={setEphemeralApiKey}
        driveConfig={driveConfig}
        onChangeDriveConfig={setDriveConfig}
        onClearActiveCourse={handleClearActiveCourse}
        openAiSyncTick={openAiSyncTick}
      />

      <main className="page-canvas" id="page-main">
        {route === '/' && (
          <VoiceHomePage
            activeCourse={activeCourse}
            quietMode={a11y.quietMode}
            commands={commands}
            onToggleCommand={(id) =>
              setCommands((prev) =>
                prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
              )
            }
            onUpdateTriggers={(id, triggers) =>
              setCommands((prev) =>
                prev.map((c) => (c.id === id ? { ...c, triggers } : c))
              )
            }
            onResetCommands={() => {
              setCommands(DEFAULT_COMMANDS);
              setStatus('Default commands restored.', 'active');
            }}
            voice={voice}
            tts={tts}
            isAwake={isAwake}
            simulatingWake={simulatingWake}
            abiResponseText={abiResponseText}
            lastHeard={lastHeard}
            statusText={statusText}
            statusTone={statusTone}
            isBusy={isBusy}
            onProceedNext={handleProceedFromHome}
            onPauseStay={() => {
              setIsAwake(false);
              setStatus('Take your time — tap Hey, ABI! whenever you are ready.', 'active');
            }}
            onExecuteCommand={(id) => void executeCommand(id, false)}
            onNavigate={navigate}
            onTypedUtterance={(text) => handleUtterance(text, false)}
            initialShowCustomize={openCommandsOnLoad}
          />
        )}

        {route === '/study' && (
          <CourseStudyPage
            course={activeCourse}
            settings={a11y}
            onChangeSettings={setA11y}
            onSwitchCourse={() => void switchToNextCourse()}
            onChangeText={(val) =>
              updateActiveCourse((prev) => ({ ...prev, inputText: val }))
            }
            onFileUploaded={handleFileUploaded}
            onClearFile={() =>
              updateActiveCourse((prev) => ({ ...prev, attachedFile: null }))
            }
            onAnalyzeText={() => void runCourseAnalysis()}
            isBusy={isBusy}
            onToggleChunkDone={(chunkId) =>
              updateActiveCourse((prev) => ({
                ...prev,
                understoodChunks: {
                  ...prev.understoodChunks,
                  [chunkId]: !prev.understoodChunks[chunkId],
                },
              }))
            }
            onToggleMicroStep={(stepId) =>
              updateActiveCourse((prev) => ({
                ...prev,
                microSteps: prev.microSteps.map((s) =>
                  s.id === stepId ? { ...s, done: !s.done } : s
                ),
              }))
            }
            tts={tts}
            onSpeakAll={() => void executeCommand('read_aloud', false)}
            onSpeakCard={(id, text) => speakIfAudible([{ id, text }])}
            proceedNotice={studyProceedNotice}
            onProceedToQuiz={() => {
              setStudyProceedNotice(null);
              navigate('/quiz');
            }}
            onDismissProceed={() => setStudyProceedNotice(null)}
          />
        )}

        {route === '/quiz' && (
          <CourseQuizPage
            course={activeCourse}
            quietMode={a11y.quietMode}
            soundEffects={a11y.soundEffects}
            onToggleSoundEffects={() =>
              setA11y((prev) => ({ ...prev, soundEffects: !prev.soundEffects }))
            }
            onSelectOption={(qId, idx) =>
              updateActiveCourse((prev) => ({
                ...prev,
                quizSelections: { ...prev.quizSelections, [qId]: idx },
              }))
            }
            onClearOption={(qId) =>
              updateActiveCourse((prev) => {
                const next = { ...prev.quizSelections };
                delete next[qId];
                return { ...prev, quizSelections: next };
              })
            }
            onResetQuiz={() =>
              updateActiveCourse((prev) => ({ ...prev, quizSelections: {} }))
            }
            onSpeakText={(id, text) => speakIfAudible([{ id, text }])}
            onGoToStudy={() => navigate('/study')}
            onGoToPlan={() => navigate('/plan')}
          />
        )}

        {route === '/plan' && (
          <LearningPlanSyncPage
            course={activeCourse}
            driveConfig={driveConfig}
            onToggleMilestone={(milestoneId) =>
              updateActiveCourse((prev) => ({
                ...prev,
                milestones: prev.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, completed: !m.completed } : m
                ),
              }))
            }
            onToggleMicroStep={(stepId) =>
              updateActiveCourse((prev) => ({
                ...prev,
                microSteps: prev.microSteps.map((s) =>
                  s.id === stepId ? { ...s, done: !s.done } : s
                ),
              }))
            }
            onSpeakPrompt={(text) => speakIfAudible([{ id: `plan-${Date.now()}`, text }])}
            onGoHome={() => navigate('/')}
            onRecordSync={(type, title, method) => {
              const timestamp = new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              updateActiveCourse((prev) => ({
                ...prev,
                syncLog: [
                  { id: `${Date.now()}`, type, title, method, timestamp },
                  ...prev.syncLog,
                ],
              }));
            }}
          />
        )}
      </main>

      <footer className="demo-status-bar" aria-label="Engine and sync mode status">
        <button
          type="button"
          className="demo-status-pill"
          onClick={() => setOpenAiSyncTick((n) => n + 1)}
          title="Tap to inspect or toggle AI & Sync mode"
        >
          <span
            className={`demo-status-dot ${isLiveAi ? 'live' : ''}`}
            aria-hidden="true"
          />
          <span>{isLiveAi ? 'Live AI' : 'Local Fallback'}</span>
          <span className="demo-status-sep" aria-hidden="true">
            ·
          </span>
          <span>{isLiveSync ? 'Live Sync' : 'Local Sync'}</span>
        </button>
      </footer>
    </div>
  );
}
