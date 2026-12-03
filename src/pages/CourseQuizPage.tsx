import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Lightbulb,
  Mic,
  MicOff,
  PauseCircle,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CourseWorkspace } from '../types/abi';
import { ConceptVisualSvg, pickVisualKind } from '../components/ConceptVisualSvg';
import {
  isProceedIntent,
  isStayIntent,
  playCorrectAnswerChime,
  useVoiceRecognition,
} from '../hooks/useSpeech';

const POSITIVE_HEADLINES = [
  "Awesome work! You're building real momentum.",
  'Nice work! You nailed that recall step.',
  "Great recall! You're locking this concept in.",
];

interface CourseQuizPageProps {
  course: CourseWorkspace;
  quietMode: boolean;
  soundEffects: boolean;
  onToggleSoundEffects: () => void;
  onSelectOption: (qId: string, idx: number) => void;
  onClearOption: (qId: string) => void;
  onResetQuiz: () => void;
  onSpeakText: (id: string, text: string) => void;
  onGoToStudy: () => void;
  onGoToPlan: () => void;
}

export const CourseQuizPage: React.FC<CourseQuizPageProps> = ({
  course,
  quietMode,
  soundEffects,
  onToggleSoundEffects,
  onSelectOption,
  onClearOption,
  onResetQuiz,
  onSpeakText,
  onGoToStudy,
  onGoToPlan,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [pausedHere, setPausedHere] = useState(false);

  useEffect(() => {
    setCurrentIdx(0);
    setPausedHere(false);
  }, [course.id, course.analysis]);

  const quiz = course.analysis?.quiz ?? [];
  const total = quiz.length;
  const safeIdx = Math.min(currentIdx, Math.max(0, total - 1));
  const currentQ = quiz[safeIdx];

  const advanceStep = () => {
    setPausedHere(false);
    if (safeIdx < total - 1) {
      setCurrentIdx((i) => Math.min(total - 1, i + 1));
    } else {
      onGoToPlan();
    }
  };

  const handleChooseOption = (questionId: string, optionIdx: number, correctIdx: number) => {
    setPausedHere(false);
    onSelectOption(questionId, optionIdx);
    if (optionIdx === correctIdx) {
      if (!quietMode && soundEffects) {
        playCorrectAnswerChime();
      }
      const headline = POSITIVE_HEADLINES[safeIdx % POSITIVE_HEADLINES.length];
      const ask =
        safeIdx < total - 1
          ? 'Ready to proceed to the next question?'
          : 'Would you like to proceed to your study plan?';
      onSpeakText(`quiz-pos-${questionId}`, `${headline} ${ask}`);
    } else {
      onSpeakText(
        `quiz-clue-${questionId}`,
        "You're close! Let's look at this clue together and try again when you're ready."
      );
    }
  };

  // Voice response for options ("Option A / B / C") AND "Yes, proceed" / "Next" / "Stay here"
  const quizVoice = useVoiceRecognition((spoken) => {
    if (!currentQ) return;
    const lower = spoken.toLowerCase().trim();
    if (isProceedIntent(lower)) {
      advanceStep();
      return;
    }
    if (isStayIntent(lower)) {
      setPausedHere(true);
      return;
    }
    if (/\b(try\s+again|retry|another\s+try)\b/i.test(lower)) {
      onClearOption(currentQ.id);
      return;
    }
    if (/\b(option\s*a|answer\s*a|first|^a$|1)\b/i.test(lower)) {
      handleChooseOption(currentQ.id, 0, currentQ.correctIndex);
    } else if (/\b(option\s*b|answer\s*b|second|^b$|2)\b/i.test(lower)) {
      handleChooseOption(currentQ.id, 1, currentQ.correctIndex);
    } else if (/\b(option\s*c|answer\s*c|third|^c$|3)\b/i.test(lower) && currentQ.options.length > 2) {
      handleChooseOption(currentQ.id, 2, currentQ.correctIndex);
    }
  });

  if (!course.analysis || total === 0 || !currentQ) {
    return (
      <section className="page-card" style={{ alignItems: 'center', textAlign: 'center', padding: '48px 20px', gap: 14 }}>
        <CheckCircle2 size={34} color="#0F766E" aria-hidden="true" />
        <h1 className="page-title" style={{ justifyContent: 'center' }}>
          {course.code} Quiz
        </h1>
        <p style={{ margin: 0, fontSize: 14.5, color: '#475569', maxWidth: '38ch' }}>
          Upload a .pdf, .txt, or .md file in <strong>{course.code}</strong> whenever you&apos;re ready to practice together.
        </p>
        <button type="button" className="btn btn-primary" onClick={onGoToStudy}>
          <FileUp size={16} aria-hidden="true" />
          <span>Proceed to Upload Study File</span>
        </button>
      </section>
    );
  }

  const picked = course.quizSelections[currentQ.id];
  const hasPicked = typeof picked === 'number';
  const isStrongRecall = hasPicked && picked === currentQ.correctIndex;
  const visualKind = currentQ.visualKind || pickVisualKind(currentQ.question, safeIdx);
  const soundActive = soundEffects && !quietMode;

  return (
    <section className="page-card" aria-label="Illustrated Active-Recall Quiz">
      <div className="page-head">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h1 className="page-title">
            <CheckCircle2 size={20} color="#0F766E" aria-hidden="true" />
            <span>{course.code} Quiz</span>
          </h1>

          <div className="step-dots" role="group" aria-label="Question steps">
            {quiz.map((item, idx) => {
              const ans = course.quizSelections[item.id];
              const completed = typeof ans === 'number' && ans === item.correctIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`step-dot ${idx === safeIdx ? 'active' : completed ? 'answered' : ''}`}
                  onClick={() => {
                    setPausedHere(false);
                    setCurrentIdx(idx);
                  }}
                  aria-label={`Question ${idx + 1}`}
                  aria-current={idx === safeIdx ? 'step' : undefined}
                >
                  {completed && idx !== safeIdx ? <Check size={14} aria-hidden="true" /> : idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`icon-btn ${soundActive ? '' : 'active'}`}
            onClick={onToggleSoundEffects}
            disabled={quietMode}
            aria-pressed={soundActive}
            aria-label={soundActive ? 'Gentle chime ON' : 'Gentle chime OFF'}
            title={quietMode ? 'Quiet Mode ON' : soundActive ? 'Chime: ON' : 'Chime: OFF'}
          >
            {soundActive ? <Bell size={16} aria-hidden="true" /> : <BellOff size={16} aria-hidden="true" />}
          </button>

          {quizVoice.supported && (
            <button
              type="button"
              className={`icon-btn ${quizVoice.listening ? 'active' : ''}`}
              onClick={() =>
                quizVoice.listening
                  ? quizVoice.stopListening()
                  : quizVoice.startListening({ silent: false, continuous: false })
              }
              aria-pressed={quizVoice.listening}
              aria-label={quizVoice.listening ? 'Stop voice reply' : 'Answer or say Proceed by voice'}
              title='Say "Option A/B/C", "Yes, proceed", or "Stay here"'
            >
              {quizVoice.listening ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            disabled={quietMode}
            onClick={() =>
              onSpeakText(
                currentQ.id,
                `Question ${safeIdx + 1}: ${currentQ.question}. ${currentQ.options
                  .map((o, i) => `Option ${String.fromCharCode(65 + i)}: ${o}`)
                  .join('. ')}`
              )
            }
            aria-label="Read question aloud"
            title={quietMode ? 'Quiet Mode ON' : 'Read Aloud'}
          >
            {quietMode ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              onResetQuiz();
              setCurrentIdx(0);
              setPausedHere(false);
            }}
            aria-label="Restart quiz"
            title="Start Fresh"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {quizVoice.listening && (
        <div className="status-pill active" style={{ alignSelf: 'flex-start' }} role="status">
          <span>Listening… Say &ldquo;Option A / B / C&rdquo;, &ldquo;Yes, proceed&rdquo;, or &ldquo;Stay here&rdquo;</span>
        </div>
      )}

      {/* Illustrated 1-Question Card */}
      <div className="quiz-box readable-surface">
        <div className="dual-coding-row" style={{ alignItems: 'center' }}>
          <ConceptVisualSvg kind={visualKind} size={58} />
          <strong style={{ fontSize: '1.05em', color: '#1E293B', flex: 1 }}>
            {currentQ.question}
          </strong>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {currentQ.options.map((opt, idx) => {
            const chosen = picked === idx;
            const cls =
              chosen && idx === currentQ.correctIndex
                ? 'quiz-opt correct'
                : chosen
                  ? 'quiz-opt hint'
                  : 'quiz-opt';

            return (
              <button
                key={idx}
                type="button"
                className={cls}
                onClick={() => handleChooseOption(currentQ.id, idx, currentQ.correctIndex)}
              >
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    background: chosen && idx === currentQ.correctIndex ? '#0F766E' : '#F4F8F8',
                    color: chosen && idx === currentQ.correctIndex ? '#FFFFFF' : '#475569',
                    fontSize: 13,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {chosen && idx === currentQ.correctIndex ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    String.fromCharCode(65 + idx)
                  )}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {/* Pop-Out Encouragement Card + "Ready to proceed?" Loop on Strong Recall */}
        {hasPicked && isStrongRecall && (
          <div className="quiz-popout-card" role="status" aria-live="polite">
            <div className="quiz-popout-head">
              <Sparkles size={19} color="#0F766E" aria-hidden="true" />
              <span>{POSITIVE_HEADLINES[safeIdx % POSITIVE_HEADLINES.length]}</span>
            </div>
            <p style={{ margin: 0, color: '#1E293B', fontSize: '0.96em' }}>
              {currentQ.supportiveExplanation}
            </p>

            {pausedHere ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <span style={{ fontSize: 13.5, color: '#0F766E', fontWeight: 600 }}>
                  Take all the time you need — tap Proceed whenever you&apos;re ready.
                </span>
                <button type="button" className="btn btn-primary" onClick={advanceStep}>
                  <span>{safeIdx < total - 1 ? 'Proceed to Next Question' : 'Proceed to Study Plan'}</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: '#0F766E' }}>
                  {safeIdx < total - 1
                    ? 'Ready to proceed to the next question?'
                    : 'Would you like to proceed to your Day 1–14 Study Plan?'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={advanceStep}
                    style={{ flex: '1 1 180px' }}
                  >
                    <span>{safeIdx < total - 1 ? 'Proceed' : 'Proceed to Study Plan'}</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setPausedHere(true)}
                  >
                    <PauseCircle size={16} aria-hidden="true" />
                    <span>Pause / Stay</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Warm, Constructive Clue Card (Zero Negative Wording) */}
        {hasPicked && !isStrongRecall && (
          <div className="quiz-gentle-card" role="status" aria-live="polite">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <Lightbulb size={19} color="#0F766E" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <strong style={{ color: '#0F766E', fontSize: 15 }}>
                  You&apos;re close — let&apos;s look at this clue together and try again when you&apos;re ready!
                </strong>
                <span style={{ fontSize: '0.95em', color: '#1E293B' }}>{currentQ.gentleHint}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onClearOption(currentQ.id)}
                style={{ flex: '1 1 150px' }}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={advanceStep}
                style={{ flex: '1 1 160px' }}
              >
                <span>Proceed to Next Step</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          className="btn btn-outline"
          disabled={safeIdx === 0}
          onClick={() => {
            setPausedHere(false);
            setCurrentIdx((i) => Math.max(0, i - 1));
          }}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Back</span>
        </button>

        <span style={{ fontSize: 13.5, color: '#475569', fontWeight: 600 }}>
          {safeIdx + 1} / {total}
        </span>

        <button
          type="button"
          className="btn btn-soft"
          disabled={safeIdx >= total - 1}
          onClick={() => {
            setPausedHere(false);
            setCurrentIdx((i) => Math.min(total - 1, i + 1));
          }}
        >
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
