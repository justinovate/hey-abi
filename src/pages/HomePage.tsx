import React, { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Layers,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { AppRoute } from '../components/AppShellChrome';
import { useLiveAudioWaveform } from '../hooks/useSpeech';

interface HomePageProps {
  voice: {
    supported: boolean;
    listening: boolean;
    needsGestureToArm: boolean;
    interimTranscript: string;
    errorMessage: string | null;
    startListening: (opts?: { silent?: boolean; continuous?: boolean }) => void;
    stopListening: () => void;
    clearError: () => void;
  };
  tts: {
    supported: boolean;
    speaking: boolean;
    paused: boolean;
    togglePause: () => void;
    stop: () => void;
  };
  isAwake: boolean;
  simulatingWake: boolean;
  abiResponseText: string;
  lastHeard: string;
  statusText: string;
  statusTone: 'idle' | 'active' | 'warn';
  isBusy: boolean;
  onTriggerWakeGreeting: (source: 'mic' | 'simulate') => void;
  onNavigate: (route: AppRoute) => void;
  onTypedUtterance: (text: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  voice,
  tts,
  isAwake,
  simulatingWake,
  abiResponseText,
  lastHeard,
  statusText,
  statusTone,
  isBusy,
  onTriggerWakeGreeting,
  onNavigate,
  onTypedUtterance,
}) => {
  const [typed, setTyped] = useState('');

  // Arm Web Speech API immediately on load; if browser blocks autoplay, arm cleanly on first interaction
  useEffect(() => {
    if (!voice.supported) return;
    voice.startListening({ silent: true, continuous: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!voice.needsGestureToArm) return;
    const armOnGesture = () => {
      voice.startListening({ silent: true, continuous: true });
    };
    window.addEventListener('pointerdown', armOnGesture, { once: true });
    window.addEventListener('keydown', armOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', armOnGesture);
      window.removeEventListener('keydown', armOnGesture);
    };
  }, [voice]);

  const waveActive = voice.listening || simulatingWake || tts.speaking;
  const waveLevels = useLiveAudioWaveform(voice.listening, simulatingWake || tts.speaking, 15);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    onTypedUtterance(typed.trim());
    setTyped('');
  };

  const handleGiantMicClick = () => {
    if (voice.errorMessage) voice.clearError();
    if (!voice.listening) {
      voice.startListening({ silent: false, continuous: true });
    }
    onTriggerWakeGreeting('mic');
  };

  const pillLabel = voice.errorMessage
    ? voice.errorMessage
    : voice.listening && voice.interimTranscript
      ? `Hearing: "${voice.interimTranscript}"`
      : voice.listening
        ? `Listening for 'Hey, ABI!'...`
        : simulatingWake
          ? `Listening for 'Hey, ABI!'...`
          : statusText;

  const pillTone = voice.errorMessage || statusTone === 'warn'
    ? 'warn'
    : voice.listening || isAwake || tts.speaking || statusTone === 'active'
      ? 'active'
      : '';

  return (
    <section className="home-stage" aria-label="Voice Home">
      {/* Live Status Pill */}
      <span className={`status-pill ${pillTone}`} role="status">
        <span>{pillLabel}</span>
      </span>

      {/* Giant Centered Clickable Mic + Concentric Halo Rings */}
      <div className={`giant-mic-wrap ${waveActive ? 'active' : ''}`}>
        <span className="mic-halo-ring ring-2" aria-hidden="true" />
        <span className="mic-halo-ring ring-1" aria-hidden="true" />
        <button
          type="button"
          className={`giant-mic-btn ${voice.listening || simulatingWake ? 'listening' : ''}`}
          onClick={handleGiantMicClick}
          aria-pressed={voice.listening || isAwake}
          aria-label="Activate Hey, ABI! voice companion"
        >
          {voice.listening ? (
            <Mic size={48} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Mic size={48} strokeWidth={2} aria-hidden="true" />
          )}
          <span className="giant-mic-label">Hey, ABI!</span>
        </button>
      </div>

      {/* Real-Time Audio Wave Signal Bars (Web Audio AnalyserNode + Reactive Fallback) */}
      <div
        className={`audio-wave-stage ${waveActive ? 'active' : ''}`}
        role="img"
        aria-label={waveActive ? 'Live audio waveform active' : 'Audio waveform idle'}
      >
        {waveLevels.map((lvl, idx) => (
          <span
            key={idx}
            className="audio-wave-bar"
            style={{ height: `${Math.round(8 + lvl * 26)}px` }}
          />
        ))}
      </div>

      {/* Secondary Controls: Simulate "Hey, ABI!" + Mute/Pause Mic */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() => onTriggerWakeGreeting('simulate')}
        >
          <Sparkles size={14} aria-hidden="true" />
          <span>Simulate &ldquo;Hey, ABI!&rdquo;</span>
        </button>

        {voice.listening && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={voice.stopListening}
          >
            <MicOff size={14} aria-hidden="true" />
            <span>Pause Mic</span>
          </button>
        )}

        {tts.supported && tts.speaking && (
          <div className="tts-pill">
            <Volume2 size={14} aria-hidden="true" />
            <button
              type="button"
              className="icon-btn"
              style={{ width: 28, height: 28 }}
              onClick={tts.togglePause}
              aria-label={tts.paused ? 'Resume audio' : 'Pause audio'}
            >
              {tts.paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 28, height: 28 }}
              onClick={tts.stop}
              aria-label="Stop audio"
            >
              <Square size={11} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Spoken Greeting Response + Quick Task Action Pills (Revealed on Wake) */}
      {isAwake && (
        <div className="abi-greeting-card" role="region" aria-label="ABI response and quick tasks">
          <p className="abi-spoken-text readable-surface">&ldquo;{abiResponseText}&rdquo;</p>

          {lastHeard && (
            <div style={{ fontSize: 12.5, color: '#475569', marginTop: -6 }}>
              Heard: <strong>&ldquo;{lastHeard}&rdquo;</strong>
            </div>
          )}

          <div className="task-action-pills" role="group" aria-label="Quick study tasks">
            <button
              type="button"
              className="task-pill-btn"
              onClick={() => onNavigate('/read')}
            >
              <Layers size={15} aria-hidden="true" />
              <span>Read &amp; Chunk</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              onClick={() => onNavigate('/quiz')}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Take a Quiz</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              onClick={() => onNavigate('/sync')}
            >
              <CalendarCheck2 size={15} aria-hidden="true" />
              <span>Google Sync</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              onClick={() => onNavigate('/commands')}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>Customize Commands</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Fallback Input Bar for Noisy Rooms */}
      <form className="typed-fallback-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="typed-fallback-input"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Say or type: 'Hey, ABI! simplify this'..."
          aria-label="Type a Hey, ABI! voice command"
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!typed.trim() || isBusy}
          aria-label="Send command"
        >
          <Send size={14} aria-hidden="true" />
        </button>
      </form>
    </section>
  );
};
