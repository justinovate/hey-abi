import React, { useCallback, useEffect, useState } from 'react';
import {
  AbiAnalysisResult,
  AccessibilitySettings,
  AttachedImage,
  CommandId,
  ConfirmedActionLog,
  SamplePreset,
  VoiceCommandConfig,
} from './types/abi';
import { DEFAULT_COMMANDS, SAMPLE_PRESETS } from './data/samples';
import { analyzeStudyMaterial, BackendHealth, fetchBackendHealth } from './engine/apiClient';
import { runDeterministicAnalysis } from './engine/deterministicEngine';
import {
  isWakeWordOnly,
  matchCommandFromUtterance,
  playGentleChime,
  useSpeechSynthesis,
  useVoiceRecognition,
} from './hooks/useSpeech';
import { AppRoute, AppShellChrome } from './components/AppShellChrome';
import { HomePage } from './pages/HomePage';
import { ReadChunkPage } from './pages/ReadChunkPage';
import { QuizPage } from './pages/QuizPage';
import { GoogleSyncPage } from './pages/GoogleSyncPage';
import { CommandsPage } from './pages/CommandsPage';

const COMMANDS_STORAGE_KEY = 'hey_abi_commands_v3';
const A11Y_STORAGE_KEY = 'hey_abi_a11y_v2';

const VALID_ROUTES: AppRoute[] = ['/', '/read', '/quiz', '/sync', '/commands'];

function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return (VALID_ROUTES.includes(clean as AppRoute) ? clean : '/') as AppRoute;
}

const DEFAULT_A11Y: AccessibilitySettings = {
  fontPreset: 'sans',
  fontSize: 'medium',
  lineHeight: 'relaxed',
  letterSpacing: 'normal',
  calmReadingMode: false,
};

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

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.pathname));
  const [a11y, setA11y] = useState<AccessibilitySettings>(loadSavedA11y);
  const [commands, setCommands] = useState<VoiceCommandConfig[]>(loadSavedCommands);
  const [focusedSyncCard, setFocusedSyncCard] = useState<'calendar' | 'docs' | null>(null);

  // Ephemeral session state (memory-only)
  const [activeSampleId, setActiveSampleId] = useState<string | null>(SAMPLE_PRESETS[0].id);
  const [inputText, setInputText] = useState<string>(SAMPLE_PRESETS[0].content);
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const [analysis, setAnalysis] = useState<AbiAnalysisResult | null>(() =>
    runDeterministicAnalysis(SAMPLE_PRESETS[0].content)
  );
  const [understoodChunks, setUnderstoodChunks] = useState<Record<string, boolean>>({});
  const [quizSelections, setQuizSelections] = useState<Record<string, number>>({});
  const [actionLog, setActionLog] = useState<ConfirmedActionLog[]>([]);

  // Engine state
  const [health, setHealth] = useState<BackendHealth>({
    reachable: false,
    geminiConfigured: false,
    model: 'Deterministic Local Parser',
  });
  const [forceOffline, setForceOffline] = useState(false);
  const [ephemeralApiKey, setEphemeralApiKey] = useState('');
  const [connectorUrl, setConnectorUrl] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const [lastHeard, setLastHeard] = useState('');
  const [isAwake, setIsAwake] = useState(false);
  const [simulatingWake, setSimulatingWake] = useState(false);
  const [abiResponseText, setAbiResponseText] = useState(
    "Hi! I'm ABI. How can I help you study today?"
  );
  const [statusText, setStatusText] = useState(`Listening for 'Hey, ABI!'...`);
  const [statusTone, setStatusTone] = useState<'idle' | 'active' | 'warn'>('idle');

  const tts = useSpeechSynthesis();

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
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

  // Apply Dyslexia & Sensory Comfort CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const fontMap = {
      sans: "'Lexend', 'Atkinson Hyperlegible', system-ui, -apple-system, 'Segoe UI', sans-serif",
      wide: "'Atkinson Hyperlegible', 'Lexend', Verdana, sans-serif",
      mono: "'JetBrains Mono', 'Cascadia Mono', ui-monospace, monospace",
    };
    const sizeMap = {
      small: '15px',
      medium: '17.5px',
      large: '20.5px',
    };
    const lineMap = {
      standard: '1.6',
      relaxed: '1.95',
      airy: '2.2',
    };
    const letterMap = {
      normal: a11y.fontPreset === 'wide' ? '0.05em' : '0.01em',
      comfortable: a11y.fontPreset === 'wide' ? '0.08em' : '0.04em',
      wide: a11y.fontPreset === 'wide' ? '0.11em' : '0.075em',
    };
    const wordMap = {
      sans: '0.02em',
      wide: '0.15em',
      mono: '0.02em',
    };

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

  const speakShortFeedback = useCallback(
    (message: string) => {
      if (tts.supported) {
        tts.speakQueue([{ id: 'voice-confirm', text: message }]);
      }
    },
    [tts]
  );

  const runAnalysis = useCallback(
    async (overrideText?: string, overrideImage?: AttachedImage | null, focusAction = 'full') => {
      const targetText = typeof overrideText === 'string' ? overrideText : inputText;
      const targetImage = overrideImage !== undefined ? overrideImage : attachedImage;

      if (!targetText.trim() && !targetImage) {
        setStatus('Load a passage on Read & Chunk first.', 'warn');
        navigate('/read');
        return null;
      }

      setIsBusy(true);
      try {
        const { result } = await analyzeStudyMaterial({
          text: targetText,
          image: targetImage,
          focusAction,
          forceOffline,
          ephemeralApiKey,
        });
        setAnalysis(result);
        setUnderstoodChunks({});
        setQuizSelections({});
        setStatus(`Ready · ${result.chunks.length} calm cards`, 'active');
        return result;
      } finally {
        setIsBusy(false);
      }
    },
    [inputText, attachedImage, forceOffline, ephemeralApiKey, navigate, setStatus]
  );

  const speakAllCards = useCallback(
    (target: AbiAnalysisResult | null) => {
      if (!target) {
        setStatus('Load a passage first to listen.', 'warn');
        navigate('/read');
        return;
      }
      tts.speakQueue(
        target.chunks.map((c, idx) => ({
          id: c.id,
          text: `Card ${idx + 1}: ${c.title}. ${c.summary}`,
        }))
      );
      setStatus(`Reading ${target.chunks.length} cards aloud.`, 'active');
    },
    [tts, navigate, setStatus]
  );

  const executeCommand = useCallback(
    async (id: CommandId, fromVoice = false) => {
      const cmd = commands.find((c) => c.id === id);
      if (!cmd || !cmd.enabled) {
        setStatus(`"${cmd?.label || id}" is turned OFF in Commands.`, 'warn');
        return;
      }

      if (id === 'read_aloud') {
        navigate('/read');
        speakAllCards(analysis);
        return;
      }

      if (id === 'simplify_chunk') {
        const res = await runAnalysis(undefined, undefined, 'simplify_chunk');
        if (res) {
          navigate('/read');
          if (fromVoice) speakShortFeedback(`Simplified into ${res.chunks.length} calm cards.`);
        }
        return;
      }

      if (id === 'generate_quiz') {
        let cur = analysis;
        if (!cur) cur = await runAnalysis(undefined, undefined, 'generate_quiz');
        if (cur) {
          navigate('/quiz');
          setStatus('Quick Check ready.', 'active');
          if (fromVoice) speakShortFeedback('Opening your quick check quiz.');
        }
        return;
      }

      if (id === 'extract_plan' || id === 'schedule_calendar' || id === 'export_docs') {
        let cur = analysis;
        if (!cur) cur = await runAnalysis(undefined, undefined, id);
        if (cur) {
          setFocusedSyncCard(id === 'export_docs' ? 'docs' : 'calendar');
          navigate('/sync');
          const msg =
            id === 'export_docs'
              ? 'Ready to confirm and export to Google Docs.'
              : 'Ready to confirm and schedule in Google Calendar.';
          setStatus(msg, 'active');
          if (fromVoice) speakShortFeedback(msg);
        }
      }
    },
    [commands, analysis, navigate, speakAllCards, runAnalysis, speakShortFeedback, setStatus]
  );

  const triggerWakeGreeting = useCallback(
    (source: 'mic' | 'simulate' | 'voice') => {
      const greeting = "Hi! I'm ABI. How can I help you study today?";
      playGentleChime();
      setIsAwake(true);
      setAbiResponseText(greeting);
      if (source === 'simulate') {
        setLastHeard('Hey, ABI!');
        setSimulatingWake(true);
        setTimeout(() => setSimulatingWake(false), 3200);
      }
      setStatus(`Listening for 'Hey, ABI!'...`, 'active');
      speakShortFeedback(greeting);
    },
    [speakShortFeedback, setStatus]
  );

  const handleUtterance = useCallback(
    (utterance: string, fromVoice = false) => {
      setLastHeard(utterance);
      const lower = utterance.toLowerCase();

      if (isWakeWordOnly(utterance)) {
        triggerWakeGreeting(fromVoice ? 'voice' : 'simulate');
        return;
      }

      if (/\b(open\s+commands|command\s+settings|customize\s+commands)\b/i.test(lower)) {
        playGentleChime();
        navigate('/commands');
        setStatus('Opened Commands settings.', 'active');
        return;
      }
      if (/\b(go\s+home|voice\s+home)\b/i.test(lower)) {
        navigate('/');
        setStatus(`Listening for 'Hey, ABI!'...`, 'active');
        return;
      }

      const { command, disabledMatch } = matchCommandFromUtterance(utterance, commands);
      if (disabledMatch) {
        setStatus(`"${disabledMatch.label}" is turned OFF in Commands.`, 'warn');
        return;
      }
      if (command) {
        playGentleChime();
        setIsAwake(true);
        executeCommand(command.id, fromVoice);
      } else {
        setStatus(`Heard "${utterance}" — try "Hey, ABI! simplify this" or "quiz me".`, 'warn');
      }
    },
    [commands, executeCommand, navigate, setStatus, triggerWakeGreeting]
  );

  const voice = useVoiceRecognition((text) => handleUtterance(text, true));

  const handleFileUploaded = async (file: AttachedImage) => {
    tts.stop();
    setActiveSampleId(null);
    setAttachedImage(file);
    const nextText = file.extractedText?.trim() || '';
    if (nextText) setInputText(nextText);
    await runAnalysis(nextText, file, 'simplify_chunk');
  };

  const handleLoadSample = async (preset: SamplePreset) => {
    tts.stop();
    setActiveSampleId(preset.id);
    setInputText(preset.content);
    setAttachedImage(null);
    await runAnalysis(preset.content, null, 'full');
  };

  const handleClearSession = () => {
    tts.stop();
    setActiveSampleId(null);
    setInputText('');
    setAttachedImage(null);
    setAnalysis(null);
    setUnderstoodChunks({});
    setQuizSelections({});
    setActionLog([]);
    setEphemeralApiKey('');
    setLastHeard('');
    setFocusedSyncCard(null);
    setStatus('Session cleared.', 'idle');
    navigate('/');
  };

  const appendConfirmedLog = (type: 'calendar' | 'docs', title: string, method: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setActionLog((prev) => [
      { id: `${Date.now()}-${Math.random()}`, type, title, method, timestamp },
      ...prev,
    ]);
    setStatus(`Confirmed · ${method}`, 'active');
  };

  const isGeminiActive = !forceOffline && (health.geminiConfigured || Boolean(ephemeralApiKey.trim()));
  const engineLabel = forceOffline ? 'Offline' : isGeminiActive ? 'Gemini' : 'Offline';

  return (
    <div className="app-shell">
      <AppShellChrome
        currentRoute={route}
        onNavigate={(next) => {
          setFocusedSyncCard(null);
          navigate(next);
        }}
        settings={a11y}
        onChangeSettings={setA11y}
        onResetSettings={() => setA11y(DEFAULT_A11Y)}
        engineLabel={engineLabel}
        serverHasKey={health.geminiConfigured}
        serverReachable={health.reachable}
        serverModel={health.model}
        forceOffline={forceOffline}
        onToggleForceOffline={setForceOffline}
        ephemeralApiKey={ephemeralApiKey}
        onChangeEphemeralApiKey={setEphemeralApiKey}
        connectorUrl={connectorUrl}
        onChangeConnectorUrl={setConnectorUrl}
        onClearSession={handleClearSession}
      />

      <main className="page-canvas" id="page-main">
        {route === '/' && (
          <HomePage
            voice={voice}
            tts={tts}
            isAwake={isAwake}
            simulatingWake={simulatingWake}
            abiResponseText={abiResponseText}
            lastHeard={lastHeard}
            statusText={statusText}
            statusTone={statusTone}
            isBusy={isBusy}
            onTriggerWakeGreeting={(src) => triggerWakeGreeting(src)}
            onNavigate={navigate}
            onTypedUtterance={(text) => handleUtterance(text, false)}
          />
        )}

        {route === '/read' && (
          <ReadChunkPage
            settings={a11y}
            onChangeSettings={setA11y}
            inputText={inputText}
            onChangeText={(v) => {
              setInputText(v);
              setActiveSampleId(null);
            }}
            attachedFile={attachedImage}
            onFileUploaded={handleFileUploaded}
            onClearFile={() => setAttachedImage(null)}
            activeSampleId={activeSampleId}
            onLoadSample={handleLoadSample}
            onAnalyze={() => runAnalysis()}
            isBusy={isBusy}
            analysis={analysis}
            understoodChunks={understoodChunks}
            onToggleDone={(id) =>
              setUnderstoodChunks((prev) => ({ ...prev, [id]: !prev[id] }))
            }
            tts={tts}
            onSpeakAll={() => speakAllCards(analysis)}
            onSpeakCard={(id, text) => tts.speakQueue([{ id, text }])}
          />
        )}

        {route === '/quiz' && (
          <QuizPage
            analysis={analysis}
            quizSelections={quizSelections}
            onSelectOption={(qId, idx) =>
              setQuizSelections((prev) => ({ ...prev, [qId]: idx }))
            }
            onResetQuiz={() => setQuizSelections({})}
            onSpeakQuestion={(id, text) => tts.speakQueue([{ id, text }])}
            onGoToRead={() => navigate('/read')}
          />
        )}

        {route === '/sync' && (
          <GoogleSyncPage
            analysis={analysis}
            connectorUrl={connectorUrl}
            focusedCard={focusedSyncCard}
            actionLog={actionLog}
            onConfirmedAction={appendConfirmedLog}
            onGoToRead={() => navigate('/read')}
          />
        )}

        {route === '/commands' && (
          <CommandsPage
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
            onTestCommand={(id) => executeCommand(id, false)}
          />
        )}
      </main>
    </div>
  );
}
