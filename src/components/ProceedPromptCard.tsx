import React from 'react';
import { ChevronRight, Mic, MicOff, PauseCircle, Sparkles, Volume2 } from 'lucide-react';

interface ProceedPromptCardProps {
  headline: string;
  question?: string;
  nextLabel: string;
  onProceed: () => void;
  onPauseStay: () => void;
  listenLabel?: string;
  onListenNow?: () => void;
  listenDisabled?: boolean;
  voiceListening?: boolean;
  onToggleVoiceReply?: () => void;
  showVoiceReply?: boolean;
}

/** Calm, positive-only step-by-step "Proceed?" prompt card */
export const ProceedPromptCard: React.FC<ProceedPromptCardProps> = ({
  headline,
  question = 'Would you like to proceed to the next step?',
  nextLabel,
  onProceed,
  onPauseStay,
  listenLabel,
  onListenNow,
  listenDisabled = false,
  voiceListening = false,
  onToggleVoiceReply,
  showVoiceReply = false,
}) => {
  return (
    <div className="quiz-popout-card" role="region" aria-live="polite" aria-label="Next step prompt">
      <div className="quiz-popout-head">
        <Sparkles size={19} color="#0F766E" aria-hidden="true" />
        <span>{headline}</span>
      </div>

      {question && (
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#1E293B' }}>
          {question}
        </p>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        {listenLabel && onListenNow && (
          <button
            type="button"
            className="btn btn-soft"
            disabled={listenDisabled}
            onClick={onListenNow}
            style={{ flex: '1 1 150px' }}
          >
            <Volume2 size={16} aria-hidden="true" />
            <span>{listenLabel}</span>
          </button>
        )}

        <button type="button" className="btn btn-primary" onClick={onProceed} style={{ flex: '1 1 170px' }}>
          <span>{nextLabel}</span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>

        <button type="button" className="btn btn-outline" onClick={onPauseStay}>
          <PauseCircle size={16} aria-hidden="true" />
          <span>Pause / Stay</span>
        </button>

        {showVoiceReply && onToggleVoiceReply && (
          <button
            type="button"
            className={`icon-btn ${voiceListening ? 'active' : ''}`}
            onClick={onToggleVoiceReply}
            aria-pressed={voiceListening}
            aria-label={voiceListening ? 'Listening for voice reply' : 'Reply by voice'}
            title='Say "Listen now", "Yes, proceed", or "Stay here"'
          >
            {voiceListening ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
          </button>
        )}
      </div>

      <div style={{ fontSize: 12, color: '#475569' }}>
        Say {listenLabel ? <><strong>&ldquo;Listen now&rdquo;</strong>, </> : null}
        <strong>&ldquo;Yes, proceed&rdquo;</strong>, or <strong>&ldquo;Stay here&rdquo;</strong> — or tap a button.
      </div>
    </div>
  );
};
