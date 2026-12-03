import React from 'react';
import { ChevronRight, Mic, MicOff, PauseCircle, Sparkles } from 'lucide-react';

interface ProceedPromptCardProps {
  headline: string;
  question?: string;
  nextLabel: string;
  onProceed: () => void;
  onPauseStay: () => void;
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

      <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#1E293B' }}>
        {question}
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <button type="button" className="btn btn-primary" onClick={onProceed} style={{ flex: '1 1 180px' }}>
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
            aria-label={voiceListening ? 'Listening for Yes proceed or Stay here' : 'Reply by voice'}
            title='Say "Yes, proceed", "Next", or "Stay here"'
          >
            {voiceListening ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
          </button>
        )}
      </div>

      <div style={{ fontSize: 12, color: '#475569' }}>
        Say <strong>&ldquo;Yes, proceed&rdquo;</strong>, <strong>&ldquo;Next&rdquo;</strong>, or{' '}
        <strong>&ldquo;Stay here&rdquo;</strong> — or tap a button above.
      </div>
    </div>
  );
};
