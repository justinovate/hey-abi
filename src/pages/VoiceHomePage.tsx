import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderOpen,
  Mic,
  MicOff,
  Pause,
  PauseCircle,
  Play,
  Presentation,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CommandId, CourseWorkspace, VoiceCommandConfig } from '../types/abi';
import { AppRoute } from '../components/AppShellChrome';
import { useLiveAudioWaveform } from '../hooks/useSpeech';

interface VoiceHomePageProps {
  activeCourse: CourseWorkspace;
  quietMode: boolean;
  commands: VoiceCommandConfig[];
  onToggleCommand: (id: CommandId) => void;
  onUpdateTriggers: (id: CommandId, triggers: string[]) => void;
  onResetCommands: () => void;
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
  onWakeAbi: () => void;
  onSwitchCourse: () => void;
  onToggleQuietMode: () => void;
  onProceedNext: () => void;
  onPauseStay: () => void;
  onExecuteCommand: (id: CommandId) => void;
  onNavigate: (route: AppRoute) => void;
  onTypedUtterance: (text: string) => void;
  initialShowCustomize?: boolean;
}

export const VoiceHomePage: React.FC<VoiceHomePageProps> = ({
  activeCourse,
  quietMode,
  commands,
  onToggleCommand,
  onUpdateTriggers,
  onResetCommands,
  voice,
  tts,
  isAwake,
  simulatingWake,
  abiResponseText,
  lastHeard,
  statusText,
  statusTone,
  isBusy,
  onWakeAbi,
  onSwitchCourse,
  onToggleQuietMode,
  onProceedNext,
  onPauseStay,
  onExecuteCommand,
  onNavigate,
  onTypedUtterance,
  initialShowCustomize = false,
}) => {
  const [typed, setTyped] = useState('');
  const [showCustomize, setShowCustomize] = useState(initialShowCustomize);

  useEffect(() => {
    if (initialShowCustomize) {
      setShowCustomize(true);
    }
  }, [initialShowCustomize]);

  // Stop live mic listening cleanly if Quiet Mode is turned on
  useEffect(() => {
    if (quietMode && voice.listening) {
      voice.stopListening();
    }
  }, [quietMode, voice]);

  const isEnabled = (id: CommandId) => commands.find((c) => c.id === id)?.enabled ?? true;
  const waveActive = voice.listening || simulatingWake || (!quietMode && tts.speaking);
  const waveLevels = useLiveAudioWaveform(
    voice.listening,
    simulatingWake || (!quietMode && tts.speaking),
    15
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    onTypedUtterance(typed.trim());
    setTyped('');
  };

  const handleGiantMic = () => {
    if (voice.errorMessage) voice.clearError();
    if (!quietMode && voice.supported && !voice.listening) {
      voice.startListening({ silent: false, continuous: true });
    }
    onWakeAbi();
  };

  const pillLabel = quietMode
    ? 'Quiet Mode · One-tap buttons & typing ready'
    : voice.errorMessage
      ? voice.errorMessage
      : voice.listening && voice.interimTranscript
        ? `Hearing: "${voice.interimTranscript}"`
        : voice.listening
          ? `Listening for "Hey, ABI!" or a study command...`
          : !voice.supported
            ? 'Tap any button or type a command below to guide ABI!'
            : statusText;

  const pillTone =
    quietMode || voice.listening || isAwake || statusTone === 'active' || Boolean(voice.errorMessage)
      ? 'active'
      : '';

  return (
    <section className="home-stage" aria-label="Voice and One-Tap Visual Controls">
      <span className={`status-pill ${pillTone}`} role="status">
        <span>{pillLabel}</span>
      </span>

      {/* Giant Circular Mic + Concentric Halos */}
      <div className={`giant-mic-wrap ${waveActive ? 'active' : ''}`}>
        <span className="mic-halo-ring ring-2" aria-hidden="true" />
        <span className="mic-halo-ring ring-1" aria-hidden="true" />
        <button
          type="button"
          className={`giant-mic-btn ${voice.listening || simulatingWake ? 'listening' : ''}`}
          onClick={handleGiantMic}
          aria-pressed={voice.listening || isAwake}
          aria-label="Wake Hey, ABI voice assistant"
        >
          {quietMode ? (
            <VolumeX size={44} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Mic size={46} strokeWidth={2} aria-hidden="true" />
          )}
          <span className="giant-mic-label">Hey, ABI!</span>
        </button>
      </div>

      {/* Live Audio Waveform Bars + Interim Speech Caption */}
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

      {voice.listening && voice.interimTranscript && (
        <div
          style={{
            fontSize: 13.5,
            fontWeight: 600,
            color: '#0F766E',
            marginTop: -8,
            maxWidth: 460,
          }}
          aria-live="polite"
        >
          &ldquo;{voice.interimTranscript}&rdquo;
        </div>
      )}

      {/* Spoken / Visual Response Card + Guided "Proceed?" Loop */}
      {isAwake && (
        <div className="abi-greeting-card" role="status">
          <img
            src={`${import.meta.env.BASE_URL || '/'}Hey%20ABI%20Logo.png`}
            alt="Hey, ABI!"
            style={{ height: 48, width: 'auto', objectFit: 'contain' }}
          />
          <p className="abi-spoken-text readable-surface">&ldquo;{abiResponseText}&rdquo;</p>
          {lastHeard && (
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: -8 }}>
              Heard: <strong>&ldquo;{lastHeard}&rdquo;</strong>
            </div>
          )}

          <div style={{ fontSize: 14, fontWeight: 700, color: '#0F766E' }}>
            Would you like to proceed to the next step?
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', width: '100%' }}>
            <button type="button" className="btn btn-primary" onClick={onProceedNext} style={{ flex: '1 1 170px' }}>
              <span>
                {activeCourse.analysis ? 'Proceed to Study Cards' : 'Proceed to Upload Notes'}
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-outline" onClick={onPauseStay}>
              <PauseCircle size={16} aria-hidden="true" />
              <span>Pause / Stay</span>
            </button>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Say <strong>&ldquo;Yes, proceed&rdquo;</strong>, <strong>&ldquo;Next&rdquo;</strong>, or{' '}
            <strong>&ldquo;Stay here&rdquo;</strong>
          </div>

          {tts.supported && tts.speaking && (
            <div className="tts-pill">
              <Volume2 size={14} aria-hidden="true" />
              <button
                type="button"
                className="icon-btn"
                style={{ width: 28, height: 28 }}
                onClick={tts.togglePause}
                aria-label={tts.paused ? 'Resume' : 'Pause'}
              >
                {tts.paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 28, height: 28 }}
                onClick={tts.stop}
                aria-label="Stop"
              >
                <Square size={11} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* One-Tap Visual Control Grid wired to canonical CommandId */}
      <div className="two-stage-grid">
        {/* Stage 1: Study & Navigation Commands */}
        <div className="stage-box">
          <span className="stage-box-label">1 · Study &amp; Navigation</span>
          <div className="stage-btn-row">
            <button
              type="button"
              className="task-pill-btn"
              disabled={!isEnabled('open_study')}
              onClick={() => onExecuteCommand('open_study')}
            >
              <FileUp size={15} aria-hidden="true" />
              <span>Upload &amp; Study</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              disabled={!isEnabled('read_aloud')}
              onClick={() => onExecuteCommand('read_aloud')}
            >
              <Volume2 size={15} aria-hidden="true" />
              <span>Read Aloud</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              onClick={() => onNavigate('/quiz')}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Take Quiz</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              disabled={!isEnabled('open_schedule')}
              onClick={() => onExecuteCommand('open_schedule')}
            >
              <CalendarClock size={15} aria-hidden="true" />
              <span>Schedule &amp; Curve</span>
            </button>
          </div>
        </div>

        {/* Stage 2: Export Packs & Mode Controls */}
        <div className="stage-box">
          <span className="stage-box-label">2 · Export &amp; Workspace</span>
          <div className="stage-btn-row">
            <button
              type="button"
              className="task-pill-btn"
              disabled={!isEnabled('export_pdf')}
              onClick={() => onExecuteCommand('export_pdf')}
            >
              <FileText size={15} aria-hidden="true" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              disabled={!isEnabled('export_pptx')}
              onClick={() => onExecuteCommand('export_pptx')}
            >
              <Presentation size={15} aria-hidden="true" />
              <span>Export PPTX</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              disabled={!isEnabled('export_docx')}
              onClick={() => onExecuteCommand('export_docx')}
            >
              <FileSpreadsheet size={15} aria-hidden="true" />
              <span>Export DOCX</span>
            </button>

            <button
              type="button"
              className="task-pill-btn"
              onClick={onSwitchCourse}
            >
              <FolderOpen size={15} aria-hidden="true" />
              <span>{activeCourse.code}</span>
            </button>

            <button
              type="button"
              className={`task-pill-btn ${quietMode ? 'selected-pill' : ''}`}
              onClick={onToggleQuietMode}
              aria-pressed={quietMode}
            >
              {quietMode ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
              <span>{quietMode ? 'Quiet: ON' : 'Quiet Mode'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Typed Fallback + Customize Toggleable Commands Button */}
      <div style={{ width: '100%', maxWidth: 560, display: 'flex', alignItems: 'center', gap: 8 }}>
        <form className="typed-fallback-form" style={{ flex: 1 }} onSubmit={handleSubmit}>
          <input
            type="text"
            className="typed-fallback-input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type or simulate: 'Hey, ABI! read aloud', 'Export PDF'..."
            aria-label="Type a voice command"
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!typed.trim() || isBusy}
            aria-label="Run command"
          >
            <Send size={14} aria-hidden="true" />
          </button>
        </form>

        {voice.listening && (
          <button
            type="button"
            className="icon-btn"
            style={{ width: 42, height: 42 }}
            onClick={voice.stopListening}
            aria-label="Pause microphone"
            title="Pause Mic"
          >
            <MicOff size={16} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className={`icon-btn ${showCustomize ? 'active' : ''}`}
          style={{ width: 42, height: 42 }}
          onClick={() => setShowCustomize((v) => !v)}
          aria-expanded={showCustomize}
          aria-label="Customize toggleable voice commands"
          title="Customize Commands"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Customizable Toggleable Commands Panel (persisted in localStorage) */}
      {showCustomize && (
        <div className="page-card" style={{ width: '100%', maxWidth: 640, textAlign: 'left' }}>
          <div className="page-head">
            <strong style={{ fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <SlidersHorizontal size={16} color="#0F766E" aria-hidden="true" />
              <span>Customize Voice Commands</span>
            </strong>
            <button type="button" className="btn btn-outline btn-sm" onClick={onResetCommands}>
              <RotateCcw size={13} aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10 }}>
            {commands.map((cmd) => (
              <div
                key={cmd.id}
                className="command-row-card"
                style={{ padding: 12, opacity: cmd.enabled ? 1 : 0.58 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>{cmd.label}</strong>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cmd.enabled}
                    aria-label={`Toggle ${cmd.label}`}
                    className={`toggle-switch ${cmd.enabled ? 'on' : ''}`}
                    onClick={() => onToggleCommand(cmd.id)}
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>

                <input
                  type="text"
                  className="form-input"
                  disabled={!cmd.enabled}
                  value={cmd.triggers.join(', ')}
                  aria-label={`${cmd.label} voice triggers`}
                  onChange={(e) => {
                    const next = e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    onUpdateTriggers(cmd.id, next);
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
