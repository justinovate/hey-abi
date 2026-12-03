import { useCallback, useEffect, useRef, useState } from 'react';
import { CommandId, VoiceCommandConfig } from '../types/abi';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/** Gentle, low-sensory Web Audio harmonic chime (soft C5 -> E5 -> G5 bell) */
export function playGentleChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 523.25, start: 0, dur: 0.28 },
      { freq: 659.25, start: 0.11, dur: 0.34 },
      { freq: 783.99, start: 0.22, dur: 0.45 },
    ];

    notes.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.085, now + start + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio context autoplay restrictions silently
  }
}

/** Soft, low-gain two-tone marimba/bell chime (sine + triangle harmonic) for correct quiz recall */
export function playCorrectAnswerChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tones = [
      { freq: 587.33, start: 0, dur: 0.32 },
      { freq: 880.0, start: 0.13, dur: 0.46 },
    ];

    tones.forEach(({ freq, start, dur }) => {
      const oscSine = ctx.createOscillator();
      const oscTri = ctx.createOscillator();
      const gain = ctx.createGain();

      oscSine.type = 'sine';
      oscTri.type = 'triangle';
      oscSine.frequency.setValueAtTime(freq, now + start);
      oscTri.frequency.setValueAtTime(freq * 2, now + start);

      const triGain = ctx.createGain();
      triGain.gain.setValueAtTime(0.18, now + start);

      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.065, now + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      oscSine.connect(gain);
      oscTri.connect(triGain);
      triGain.connect(gain);
      gain.connect(ctx.destination);

      oscSine.start(now + start);
      oscTri.start(now + start);
      oscSine.stop(now + start + dur + 0.02);
      oscTri.stop(now + start + dur + 0.02);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 950);
  } catch {
    // Ignore autoplay blocks gracefully
  }
}

/** Normalize speech transcripts: lowercase, strip punctuation, collapse extra spaces */
export function normalizeSpeechText(utterance: string): string {
  return utterance
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches phonetic & spelling variants of "ABI":
 * "abi", "abby", "abbie", "abbey", "avi", "avy", "abie", "a b i"
 */
const ABI_PHONETIC = '(?:a\\s+b\\s+i|a+[bv]+(?:ie|ey|[iy]+))';
const WAKE_ONLY_REGEX = new RegExp(
  `^(?:(?:hey|hi|hello|ok|okay|yo)\\s+)?${ABI_PHONETIC}(?:\\s+(?:there|please))?$`,
  'i'
);
const WAKE_PREFIX_REGEX = new RegExp(
  `^(?:(?:hey|hi|hello|ok|okay|yo)\\s+)?${ABI_PHONETIC}\\b\\s*`,
  'i'
);

export function isWakeWordOnly(utterance: string): boolean {
  const normalized = normalizeSpeechText(utterance);
  if (!normalized) return false;
  return WAKE_ONLY_REGEX.test(normalized);
}

export function stripWakePrefix(utterance: string): string {
  const normalized = normalizeSpeechText(utterance);
  return normalized.replace(WAKE_PREFIX_REGEX, '').trim();
}

export function isProceedIntent(utterance: string): boolean {
  const normalized = stripWakePrefix(utterance) || normalizeSpeechText(utterance);
  return /\b(yes|yeah|yep|sure|okay|ok|proceed|next|continue|go\s*ahead|lets\s*go|ready|sige|oo)\b/i.test(
    normalized
  );
}

export function isStayIntent(utterance: string): boolean {
  const normalized = stripWakePrefix(utterance) || normalizeSpeechText(utterance);
  return /\b(stay|stay\s*here|pause|wait|hold\s*on|not\s*yet|later|sandali|teka)\b/i.test(
    normalized
  );
}

export function matchCommandFromUtterance(
  utterance: string,
  commands: VoiceCommandConfig[]
): { command: VoiceCommandConfig | null; disabledMatch: VoiceCommandConfig | null } {
  const normalized = normalizeSpeechText(utterance);
  if (!normalized) return { command: null, disabledMatch: null };

  const withoutWake = stripWakePrefix(normalized);
  const candidate = withoutWake || normalized;

  // 1. Exact or substring match against customizable VoiceCommandConfig triggers first
  //    (longest trigger wins when multiple phrases overlap)
  let bestEnabled: { cmd: VoiceCommandConfig; score: number } | null = null;
  let bestDisabled: { cmd: VoiceCommandConfig; score: number } | null = null;

  for (const cmd of commands) {
    for (const rawTrigger of cmd.triggers) {
      const t = normalizeSpeechText(rawTrigger);
      if (!t) continue;
      const tNoWake = stripWakePrefix(t);
      const matched =
        normalized === t ||
        candidate === t ||
        normalized.includes(t) ||
        (tNoWake.length >= 3 && (candidate === tNoWake || candidate.includes(tNoWake)));

      if (matched) {
        const score = Math.max(t.length, tNoWake.length);
        if (cmd.enabled) {
          if (!bestEnabled || score > bestEnabled.score) {
            bestEnabled = { cmd, score };
          }
        } else if (!bestDisabled || score > bestDisabled.score) {
          bestDisabled = { cmd, score };
        }
      }
    }
  }

  if (bestEnabled) return { command: bestEnabled.cmd, disabledMatch: null };
  if (bestDisabled) return { command: null, disabledMatch: bestDisabled.cmd };

  // 2. Forgiving fallback keyword intent matching for canonical CommandId commands
  const intentRules: Array<{ id: CommandId; regex: RegExp }> = [
    { id: 'export_pdf', regex: /\b(export|save|make|create|download|generate)\b.*\bpdf\b|\bpdf\s*(pack|file|export)\b/i },
    {
      id: 'export_pptx',
      regex: /\b(export|save|make|create|download|generate)\b.*\b(pptx|ppt|slides|powerpoint|deck)\b|\b(pptx|slides)\s*(pack|export)\b/i,
    },
    {
      id: 'export_docx',
      regex: /\b(export|save|make|create|download|generate)\b.*\b(docx|doc|word|document)\b|\bdocx\s*(pack|guide|export)\b/i,
    },
    {
      id: 'open_schedule',
      regex: /\b(open\s*schedule|schedule|reminder|calendar|canvas|notion|apple\s*reminder|learning\s*curve|drive|sync|study\s*plan|day\s*1|day\s*3|day\s*7|day\s*14)\b/i,
    },
    {
      id: 'open_study',
      regex: /\b(open\s*study|upload|study\s*cards|read\s*and\s*chunk|chunk|my\s*notes)\b/i,
    },
    {
      id: 'read_aloud',
      regex: /\b(read\s*aloud|read\s*summary|read\s*my\s*notes|read\s*cards|listen|speak|basahin)\b/i,
    },
  ];

  for (const rule of intentRules) {
    if (rule.regex.test(candidate)) {
      const cmd = commands.find((c) => c.id === rule.id) || null;
      if (cmd) {
        return cmd.enabled
          ? { command: cmd, disabledMatch: null }
          : { command: null, disabledMatch: cmd };
      }
    }
  }

  return { command: null, disabledMatch: null };
}

const FATAL_SPEECH_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);

export function useVoiceRecognition(onFinalTranscript: (transcript: string) => void) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState(false);
  const [needsGestureToArm, setNeedsGestureToArm] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const keepAliveRef = useRef(false);
  const isActiveRef = useRef(false);
  const isStartingRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const callbackRef = useRef(onFinalTranscript);

  useEffect(() => {
    callbackRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    keepAliveRef.current = false;
    isStartingRef.current = false;
    isActiveRef.current = false;
    clearRestartTimer();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // ignore already-stopped errors
      }
    }
    setListening(false);
    setInterimTranscript('');
  }, [clearRestartTimer]);

  const launchInstance = useCallback(
    (continuous: boolean, silent: boolean) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        keepAliveRef.current = false;
        isStartingRef.current = false;
        isActiveRef.current = false;
        if (!silent) {
          setErrorMessage('One-tap buttons and typing are ready right here so we can keep moving!');
        }
        return;
      }

      if (isActiveRef.current || isStartingRef.current) return;
      clearRestartTimer();
      isStartingRef.current = true;

      try {
        const recognition = new Ctor();
        recognition.continuous = continuous;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          isStartingRef.current = false;
          isActiveRef.current = true;
          setListening(true);
          setNeedsGestureToArm(false);
          setErrorMessage(null);
        };

        recognition.onresult = (event) => {
          let interim = '';
          let finalText = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const piece = event.results[i][0]?.transcript || '';
            if (event.results[i].isFinal) {
              finalText += piece;
            } else {
              interim += piece;
            }
          }
          const liveDisplay = (finalText || interim).trim();
          if (liveDisplay) {
            setInterimTranscript(liveDisplay);
          }
          if (finalText.trim()) {
            callbackRef.current(finalText.trim());
            // Clear interim caption gently once handled
            setInterimTranscript('');
          }
        };

        recognition.onerror = (event) => {
          isStartingRef.current = false;
          isActiveRef.current = false;
          setListening(false);
          const code = event?.error || '';

          if (FATAL_SPEECH_ERRORS.has(code)) {
            keepAliveRef.current = false;
            clearRestartTimer();
            setNeedsGestureToArm(code === 'not-allowed' || code === 'service-not-allowed');
            setErrorMessage(
              'Voice is taking a breather — use the one-tap buttons or type a command right below!'
            );
            return;
          }

          if (code === 'no-speech' || code === 'aborted') {
            // Stay calm; onend will safely restart if keepAliveRef is still true
            return;
          }

          if (!silent) {
            setErrorMessage(
              'Ambient noise paused voice listening — tap the mic again or pick any button below!'
            );
          }
        };

        recognition.onend = () => {
          isStartingRef.current = false;
          isActiveRef.current = false;
          setListening(false);
          if (recognitionRef.current === recognition) {
            recognitionRef.current = null;
          }

          // Safe, non-overlapping restart only when explicitly kept alive
          if (keepAliveRef.current) {
            clearRestartTimer();
            restartTimerRef.current = window.setTimeout(() => {
              restartTimerRef.current = null;
              if (keepAliveRef.current && !isActiveRef.current && !isStartingRef.current) {
                launchInstance(continuous, true);
              }
            }, 420);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        isStartingRef.current = false;
        isActiveRef.current = false;
        keepAliveRef.current = false;
        setListening(false);
        if (!silent) {
          setErrorMessage('One-tap buttons and typing are ready right here so we can keep moving!');
        }
      }
    },
    [clearRestartTimer]
  );

  const startListening = useCallback(
    (options?: { silent?: boolean; continuous?: boolean }) => {
      const silent = options?.silent ?? false;
      const continuous = options?.continuous ?? true;
      setErrorMessage(null);
      setNeedsGestureToArm(false);
      keepAliveRef.current = continuous;
      launchInstance(continuous, silent);
    },
    [launchInstance]
  );

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    supported,
    listening,
    needsGestureToArm,
    interimTranscript,
    errorMessage,
    startListening,
    stopListening,
    clearError: () => setErrorMessage(null),
  };
}

/** Real-time Web Audio API AnalyserNode bars with mobile-safe smooth reactive fallback */
export function useLiveAudioWaveform(
  micActive: boolean,
  reactiveFallback: boolean,
  barCount = 15
): number[] {
  const [levels, setLevels] = useState<number[]>(() => Array(barCount).fill(0.16));

  useEffect(() => {
    let rafId = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let dataArray: Uint8Array | null = null;
    let cancelled = false;

    const runFallbackLoop = () => {
      const tick = (t: number) => {
        if (cancelled) return;
        const phase = t / 210;
        const next = Array.from({ length: barCount }, (_, i) => {
          const centerWeight = 1 - Math.abs(i - (barCount - 1) / 2) / ((barCount + 1) / 2);
          const wave =
            0.5 +
            0.35 * Math.sin(phase + i * 0.58) +
            0.15 * Math.cos(phase * 1.7 - i * 0.9);
          return Math.max(0.14, Math.min(1, 0.16 + wave * centerWeight * 0.84));
        });
        setLevels(next);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    const isMobileDevice =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    const startMicAnalyser = async () => {
      // On mobile browsers, avoid opening a second getUserMedia audio stream while SpeechRecognition
      // holds the hardware mic so SpeechRecognition never drops with audio-capture.
      if (
        isMobileDevice ||
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        runFallbackLoop();
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          runFallbackLoop();
          return;
        }
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.78;
        source.connect(analyser);
        dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = (t: number) => {
          if (cancelled || !analyser || !dataArray) return;
          analyser.getByteFrequencyData(dataArray as Uint8Array<ArrayBuffer>);
          const phase = t / 320;
          const next = Array.from({ length: barCount }, (_, i) => {
            const bin = Math.min(
              dataArray!.length - 1,
              Math.floor((i / barCount) * (dataArray!.length * 0.7))
            );
            const amp = dataArray![bin] / 255;
            const centerWeight = 1 - Math.abs(i - (barCount - 1) / 2) / (barCount * 0.75);
            const subtleIdle = 0.16 + 0.08 * Math.sin(phase + i * 0.6) * centerWeight;
            return Math.max(0.14, Math.min(1, Math.max(subtleIdle, amp * 1.15)));
          });
          setLevels(next);
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        // Fallback gracefully if getUserMedia is unavailable or blocked
        runFallbackLoop();
      }
    };

    if (micActive) {
      startMicAnalyser();
    } else if (reactiveFallback) {
      runFallbackLoop();
    } else {
      setLevels(Array(barCount).fill(0.16));
    }

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
    };
  }, [micActive, reactiveFallback, barCount]);

  return levels;
}

export function useSpeechSynthesis() {
  const [supported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(0.95);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0 && !selectedVoiceUri) {
        const preferred =
          list.find((v) => /natural|google us english|aria|jenny|samantha/i.test(v.name)) ||
          list.find((v) => v.lang.startsWith('en')) ||
          list[0];
        if (preferred) setSelectedVoiceUri(preferred.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [supported, selectedVoiceUri]);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
    setActiveSegmentId(null);
  }, [supported]);

  const speakQueue = useCallback(
    (segments: Array<{ id: string; text: string }>) => {
      if (!supported || segments.length === 0) return;
      window.speechSynthesis.cancel();
      setPaused(false);

      const chosenVoice = voices.find((v) => v.voiceURI === selectedVoiceUri);

      segments.forEach((seg, idx) => {
        const utter = new SpeechSynthesisUtterance(seg.text);
        utter.rate = rate;
        utter.pitch = 1;
        if (chosenVoice) utter.voice = chosenVoice;

        utter.onstart = () => {
          setSpeaking(true);
          setActiveSegmentId(seg.id);
        };
        utter.onend = () => {
          if (idx === segments.length - 1) {
            setSpeaking(false);
            setPaused(false);
            setActiveSegmentId(null);
          }
        };
        utter.onerror = () => {
          setSpeaking(false);
          setPaused(false);
          setActiveSegmentId(null);
        };

        window.speechSynthesis.speak(utter);
      });
    },
    [supported, voices, selectedVoiceUri, rate]
  );

  const togglePause = useCallback(() => {
    if (!supported || !speaking) return;
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  }, [supported, speaking, paused]);

  return {
    supported,
    speaking,
    paused,
    rate,
    setRate,
    voices,
    selectedVoiceUri,
    setSelectedVoiceUri,
    activeSegmentId,
    speakQueue,
    togglePause,
    stop,
  };
}
