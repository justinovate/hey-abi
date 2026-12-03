import React, { useCallback, useEffect, useState } from 'react';
import {
  AccessibilitySettings,
  AttachedFile,
  CommandId,
  ConfirmedActionLog,
  CourseWorkspace,
  DriveConfig,
  DriveFileEntry,
  ExportFormat,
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
  buildLearningCurvePoints,
  buildScheduledStudyItems,
  buildThreeStepMicroActions,
  createEmptyCourseWorkspace,
} from './utils/appSyncHelpers';
import { AppRoute, AppShellChrome } from './components/AppShellChrome';
import { VoiceHomePage } from './pages/VoiceHomePage';
import { CourseStudyPage } from './pages/CourseStudyPage';
import { CourseQuizPage } from './pages/CourseQuizPage';
import { LearningPlanSyncPage } from './pages/LearningPlanSyncPage';

const A11Y_STORAGE_KEY = 'hey_abi_a11y_v5';
const COMMANDS_STORAGE_KEY = 'hey_abi_commands_v5';
const WORKSPACES_STORAGE_KEY = 'hey_abi_workspaces_v2';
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
  theme: 'sunlit',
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
      lineHeight: ['standard', 'relaxed', 'airy'].includes(parsed.lineHeight)
        ? parsed.lineHeight
        : DEFAULT_A11Y.lineHeight,
      letterSpacing: ['normal', 'comfortable', 'wide'].includes(parsed.letterSpacing)
        ? parsed.letterSpacing
        : DEFAULT_A11Y.letterSpacing,
      theme: parsed.theme === 'dark' ? 'dark' : 'sunlit',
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
    if (!Array.isArray(parsed)) return DEFAULT_COMMANDS;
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
        return saved.map((c) => {
          const base = createEmptyCourseWorkspace(c.id, c.name, c.code);
          const scheduledItems =
            Array.isArray(c.scheduledItems) && c.scheduledItems.length > 0
              ? c.scheduledItems
              : base.scheduledItems;
          const learningCurve =
            Array.isArray(c.learningCurve) && c.learningCurve.length > 0
              ? c.learningCurve
              : buildLearningCurvePoints(c.analysis?.title || c.name, scheduledItems);
          return {
            ...base,
            ...c,
            scheduledItems,
            learningCurve,
            driveFiles: Array.isArray(c.driveFiles) ? c.driveFiles : [],
            syncLog: Array.isArray(c.syncLog) ? c.syncLog : [],
          };
        });
      }
    }
  } catch {
    // ignore
  }
  // Clean empty isolated workspaces — zero preloaded sample study text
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
  const [pendingExportFormat, setPendingExportFormat] = useState<ExportFormat>('pdf');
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

  // Voice assistant state
  const [lastHeard, setLastHeard] = useState('');
  const [isAwake, setIsAwake] = useState(false);
  const [simulatingWake, setSimulatingWake] = useState(false);
  const [abiResponseText, setAbiResponseText] = useState(
    "Hi! I'm ABI. How can I help you study today?"
  );
  const [studyProceedNotice, setStudyProceedNotice] = useState<string | null>(null);
  const [statusText, setStatusText] = useState(`Listening for 'Hey, ABI!'...`);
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

  // Apply Display Comfort & Theme variables ('sunlit' #F4F8F8 + #0F766E vs 'dark')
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

    root.setAttribute('data-theme', a11y.theme);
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
        const { result } = await analyzeStudyMaterial({
          text: targetText,
          file: targetFile,
          focusAction: 'full',
          forceOffline,
          ephemeralApiKey,
        });

        const nextSchedule = buildScheduledStudyItems(result.title);
        const nextCurve = buildLearningCurvePoints(result.title, nextSchedule, 0, 0);

        updateActiveCourse((prev) => ({
          ...prev,
          analysis: result,
          understoodChunks: {},
          quizSelections: {},
          microSteps: buildThreeStepMicroActions(prev.name, result),
          scheduledItems: nextSchedule,
          learningCurve: nextCurve,
        }));

        setStudyProceedNotice('Your study cards are ready.');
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

  const wakeAbi = useCallback(
    (fromVoice = false) => {
      const greeting = "Hi! I'm ABI. How can I help you study today?";
      if (!a11y.quietMode) playGentleChime();
      setIsAwake(true);
      setAbiResponseText(greeting);
      if (!fromVoice) {
        setLastHeard('Hey, ABI!');
        setSimulatingWake(true);
        setTimeout(() => setSimulatingWake(false), 2600);
      }
      setStatus(
        a11y.quietMode ? 'Quiet Mode · One-tap controls ready' : `Listening for 'Hey, ABI!'...`,
        'active'
      );
      speakIfAudible([
        { id: 'wake-greeting', text: `${greeting} Would you like to proceed to the next step?` },
      ]);
    },
    [a11y.quietMode, setStatus, speakIfAudible]
  );

  const toggleQuietMode = useCallback(() => {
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
  }, [a11y.quietMode, tts, setStatus]);

  const executeCommand = useCallback(
    async (id: CommandId, _fromVoice = false) => {
      const cmd = commands.find((c) => c.id === id);
      if (!cmd || !cmd.enabled) {
        setStatus(`"${cmd?.label || id}" is resting in Customize Commands — turn it on anytime!`, 'active');
        return;
      }

      if (id === 'open_study') {
        if (!a11y.quietMode) playGentleChime();
        navigate('/study');
        const msg = activeCourse.analysis
          ? `Opened your study cards for ${activeCourse.code}.`
          : `Ready for your upload in ${activeCourse.code}.`;
        setStatus(msg, 'active');
        speakIfAudible([{ id: 'open-study', text: msg }]);
        return;
      }

      if (id === 'open_schedule') {
        if (!a11y.quietMode) playGentleChime();
        navigate('/plan');
        const msg = `Opened your Day 1, 3, 7, and 14 learning schedule and Drive sync for ${activeCourse.code}.`;
        setStatus(msg, 'active');
        speakIfAudible([{ id: 'open-sched', text: msg }]);
        return;
      }

      if (id === 'export_pdf' || id === 'export_pptx' || id === 'export_docx') {
        const format: ExportFormat =
          id === 'export_pdf' ? 'pdf' : id === 'export_pptx' ? 'pptx' : 'docx';
        if (!a11y.quietMode) playGentleChime();
        setPendingExportFormat(format);
        navigate('/plan');
        const msg = activeCourse.analysis
          ? `Selected ${format.toUpperCase()} export for ${activeCourse.code}. Please confirm below to save or sync.`
          : `Upload study notes in ${activeCourse.code} first, then confirm your ${format.toUpperCase()} export.`;
        setStatus(msg, 'active');
        speakIfAudible([{ id: `exp-${format}`, text: msg }]);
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
    [commands, a11y.quietMode, activeCourse, navigate, speakIfAudible, setStatus]
  );

  const handleProceedFromHome = useCallback(() => {
    setIsAwake(false);
    navigate('/study');
  }, [navigate]);

  const handleUtterance = useCallback(
    (utterance: string, fromVoice = false) => {
      setLastHeard(utterance);
      const lower = utterance.toLowerCase();

      if (isWakeWordOnly(utterance)) {
        wakeAbi(fromVoice);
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
      if (/\b(switch\s+course|next\s+course|change\s+course)\b/i.test(lower)) {
        const next = switchToNextCourse();
        setIsAwake(true);
        setAbiResponseText(`Switched to ${next.code} (${next.name}).`);
        speakIfAudible([{ id: 'switch-course', text: `Switched to ${next.code}.` }]);
        return;
      }
      if (/\b(quiet\s+mode|silent\s+mode|mute\s+voice)\b/i.test(lower)) {
        toggleQuietMode();
        return;
      }
      if (/\b(make\s+quiz|quiz\s+me|take\s+a?\s*quiz|active\s+recall)\b/i.test(lower)) {
        if (!a11y.quietMode) playGentleChime();
        navigate('/quiz');
        const msg = activeCourse.analysis
          ? `Opened quiz for ${activeCourse.code}.`
          : `Upload notes in ${activeCourse.code} to start your quiz.`;
        setStatus(msg, 'active');
        speakIfAudible([{ id: 'nav-quiz', text: msg }]);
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
    [
      commands,
      executeCommand,
      handleProceedFromHome,
      isAwake,
      setStatus,
      wakeAbi,
      switchToNextCourse,
      toggleQuietMode,
      speakIfAudible,
      a11y.quietMode,
      navigate,
      activeCourse,
    ]
  );

  const voice = useVoiceRecognition((text) => handleUtterance(text, true));

  const handleFileUploaded = async (file: AttachedFile) => {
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

  const handleToggleScheduledItem = (itemId: string) => {
    updateActiveCourse((prev) => {
      const scheduledItems = prev.scheduledItems.map((item) =>
        item.id === itemId ? { ...item, completed: !item.completed } : item
      );
      const chunksDone = Object.values(prev.understoodChunks).filter(Boolean).length;
      const quizTotal = prev.analysis?.quiz.length || 0;
      const quizCorrect = prev.analysis
        ? prev.analysis.quiz.filter((q) => prev.quizSelections[q.id] === q.correctIndex).length
        : 0;
      const recallBoost = quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : 0;
      return {
        ...prev,
        scheduledItems,
        learningCurve: buildLearningCurvePoints(
          prev.analysis?.title || prev.name,
          scheduledItems,
          recallBoost,
          chunksDone
        ),
      };
    });
  };

  const handleSelectQuizOption = (qId: string, idx: number) => {
    updateActiveCourse((prev) => {
      const nextSelections = { ...prev.quizSelections, [qId]: idx };
      const quiz = prev.analysis?.quiz || [];
      const correctCount = quiz.filter((q) => nextSelections[q.id] === q.correctIndex).length;
      const recallPct = quiz.length > 0 ? Math.round((correctCount / quiz.length) * 100) : 0;
      const chunksDone = Object.values(prev.understoodChunks).filter(Boolean).length;

      // Auto-mark Day 1 · Initial complete once at least 1 strong recall answer is achieved
      const scheduledItems = prev.scheduledItems.map((item, i) =>
        i === 0 && correctCount > 0 ? { ...item, completed: true } : item
      );

      return {
        ...prev,
        quizSelections: nextSelections,
        scheduledItems,
        learningCurve: buildLearningCurvePoints(
          prev.analysis?.title || prev.name,
          scheduledItems,
          recallPct,
          chunksDone
        ),
      };
    });
  };

  const handleUpdateDriveFiles = (files: DriveFileEntry[]) => {
    updateActiveCourse((prev) => ({ ...prev, driveFiles: files }));
  };

  const handleAppendDriveFile = (entry: DriveFileEntry) => {
    updateActiveCourse((prev) => ({
      ...prev,
      driveFiles: [entry, ...prev.driveFiles.filter((f) => f.id !== entry.id)],
    }));
  };

  const isLiveAi = !forceOffline && (health.geminiConfigured || Boolean(ephemeralApiKey.trim()));
  const isLiveSync =
    health.driveConfigured ||
    Boolean(driveConfig.accessToken.trim() || driveConfig.webhookUrl.trim());
  const engineLabel = isLiveAi ? 'Live AI' : 'Local Fallback';

  return (
    <div
      className="app-shell"
      data-theme={a11y.theme}
      data-quiet-mode={a11y.quietMode ? 'true' : 'false'}
    >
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
            onWakeAbi={() => wakeAbi(false)}
            onSwitchCourse={() => {
              const next = switchToNextCourse();
              setIsAwake(true);
              setAbiResponseText(`Switched to ${next.code} (${next.name}).`);
            }}
            onToggleQuietMode={toggleQuietMode}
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
              updateActiveCourse((prev) => {
                const understoodChunks = {
                  ...prev.understoodChunks,
                  [chunkId]: !prev.understoodChunks[chunkId],
                };
                const chunksDone = Object.values(understoodChunks).filter(Boolean).length;
                return {
                  ...prev,
                  understoodChunks,
                  learningCurve: buildLearningCurvePoints(
                    prev.analysis?.title || prev.name,
                    prev.scheduledItems,
                    0,
                    chunksDone
                  ),
                };
              })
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
            onSelectOption={handleSelectQuizOption}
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
            initialExportFormat={pendingExportFormat}
            onToggleScheduledItem={handleToggleScheduledItem}
            onToggleMicroStep={(stepId) =>
              updateActiveCourse((prev) => ({
                ...prev,
                microSteps: prev.microSteps.map((s) =>
                  s.id === stepId ? { ...s, done: !s.done } : s
                ),
              }))
            }
            onUpdateDriveFiles={handleUpdateDriveFiles}
            onAppendDriveFile={handleAppendDriveFile}
            onSpeakPrompt={(text) => speakIfAudible([{ id: `plan-${Date.now()}`, text }])}
            onGoHome={() => navigate('/')}
            onRecordSync={(type: ConfirmedActionLog['type'], title: string, method: string) => {
              const timestamp = new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              const entry: ConfirmedActionLog = {
                id: `${Date.now()}`,
                type,
                title,
                method,
                timestamp,
              };
              updateActiveCourse((prev) => ({
                ...prev,
                syncLog: [entry, ...prev.syncLog],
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
