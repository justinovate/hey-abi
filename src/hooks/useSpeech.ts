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
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/** Gentle, low-sensory Web Audio harmonic chime (soft C5 -> G5 bell) */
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
      { freq: 523.25, start: 0, dur: 0.28 }, // C5
      { freq: 659.25, start: 0.11, dur: 0.34 }, // E5
      { freq: 783.99, start: 0.22, dur: 0.45 }, // G5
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
      { freq: 587.33, start: 0, dur: 0.32 }, // D5
      { freq: 880.0, start: 0.13, dur: 0.46 }, // A5 (calm open fifth)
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

export function isWakeWordOnly(utterance: string): boolean {
  const normalized = utterance
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /^(hey|hi|hello|ok|okay)?\s*a+b+[iy]+(\s+there|\s+please)?$/i.test(normalized);
}

export function isProceedIntent(utterance: string): boolean {
  const normalized = utterance
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /\b(yes|yeah|yep|sure|okay|ok|proceed|next|continue|go\s*ahead|let'?s\s*go|ready|sige|oo)\b/i.test(
    normalized
  );
}

export function isStayIntent(utterance: string): boolean {
  const normalized = utterance
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /\b(stay|stay\s*here|pause|wait|hold\s*on|not\s*yet|later|sandali|teka)\b/i.test(
    normalized
  );
}

export function matchCommandFromUtterance(
  utterance: string,
  commands: VoiceCommandConfig[]
): { command: VoiceCommandConfig | null; disabledMatch: VoiceCommandConfig | null } {
  const normalized = utterance
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return { command: null, disabledMatch: null };

  const withoutWake = normalized
    .replace(/^(hey|hi|hello|ok|okay)\s+a+b+[iy]+\s*/i, '')
    .replace(/^abi\s+/i, '')
    .trim();

  // 1. Exact or substring match against user-customized triggers first
  for (const cmd of commands) {
    for (const rawTrigger of cmd.triggers) {
      const t = rawTrigger
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!t) continue;
      const tNoWake = t.replace(/^(hey|hi|ok|okay)\s+a+b+[iy]+\s*/i, '').trim();
      if (
        normalized.includes(t) ||
        (tNoWake.length >= 4 && (normalized.includes(tNoWake) || withoutWake.includes(tNoWake)))
      ) {
        return cmd.enabled
          ? { command: cmd, disabledMatch: null }
          : { command: null, disabledMatch: cmd };
      }
    }
  }

  // 2. Fallback keyword intent matching for canonical CommandId commands
  const intentRules: Array<{ id: CommandId; regex: RegExp }> = [
    { id: 'export_pdf', regex: /\b(export|save|make|create|download)\s+.*pdf\b/i },
    { id: 'export_pptx', regex: /\b(export|save|make|create|download)\s+.*(pptx|ppt|slides|powerpoint)\b/i },
    { id: 'export_docx', regex: /\b(export|save|make|create|download)\s+.*(docx|doc|word)\b/i },
    {
      id: 'open_schedule',
      regex: /\b(open\s*schedule|schedule|reminder|calendar|canvas|notion|apple\s*reminder|learning\s*curve|drive|sync|plan|day\s*1|day\s*3|day\s*7|day\s*14)\b/i,
    },
    { id: 'open_study', regex: /\b(open\s*study|upload|study\s*cards|chunk|notes|read\s*and\s*chunk)\b/i },
    { id: 'read_aloud', regex: /\b(read\s*aloud|read|speak|listen|summary|basahin)\b/i },
  ];

  for (const rule of intentRules) {
    if (rule.regex.test(withoutWake || normalized)) {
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

export function useVoiceRecognition(onFinalTranscript: (transcript: string) => void) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState(false);
  const [needsGestureToArm, setNeedsGestureToArm] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const keepAliveRef = useRef(false);
  const callbackRef = useRef(onFinalTranscript);

  useEffect(() => {
    callbackRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stopListening = useCallback(() => {
    keepAliveRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback((options?: { silent?: boolean; continuous?: boolean }) => {
    const silent = options?.silent ?? false;
    const continuous = options?.continuous ?? true;
    const Ctor = getSpeechRecognitionCtor();

    if (!Ctor) {
      if (!silent) {
        setErrorMessage('One-tap buttons and typing are ready right here so we can keep moving!');
      }
      return;
    }

    if (recognitionRef.current && listening) return;

    setErrorMessage(null);
    setNeedsGestureToArm(false);
    keepAliveRef.current = continuous;

    try {
      const recognition = new Ctor();
      recognition.continuous = continuous;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setListening(true);
        setNeedsGestureToArm(false);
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
        setInterimTranscript(interim || finalText);
        if (finalText.trim()) {
          callbackRef.current(finalText.trim());
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          keepAliveRef.current = false;
          if (silent) {
            setNeedsGestureToArm(true);
          } else {
            setErrorMessage('One-tap Proceed and study buttons are ready right here — tap anytime!');
          }
        } else if (event.error === 'no-speech') {
          // Calmly stay ready
        } else if (event.error !== 'aborted' && !silent) {
          setErrorMessage('Voice paused for a moment — tap Proceed or any button to keep going!');
        }
      };

      recognition.onend = () => {
        setListening(false);
        if (keepAliveRef.current) {
          setTimeout(() => {
            if (keepAliveRef.current) {
              try {
                recognition.start();
              } catch {
                keepAliveRef.current = false;
                setNeedsGestureToArm(true);
              }
            }
          }, 350);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      keepAliveRef.current = false;
      if (silent) {
        setNeedsGestureToArm(true);
      } else {
        setErrorMessage('One-tap buttons and typing are ready right here so we can keep moving!');
      }
    }
  }, [listening]);

  useEffect(() => {
    return () => {
      keepAliveRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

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

/** Real-time Web Audio API AnalyserNode bars with smooth reactive fallback */
export function useLiveAudioWaveform(micActive: boolean, reactiveFallback: boolean, barCount = 15): number[] {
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

    const startMicAnalyser = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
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
            const bin = Math.min(dataArray!.length - 1, Math.floor((i / barCount) * (dataArray!.length * 0.7)));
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
