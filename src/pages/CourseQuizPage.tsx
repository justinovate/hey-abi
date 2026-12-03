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
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CourseWorkspace } from '../types/abi';
import { ConceptVisualSvg, pickVisualKind } from '../components/ConceptVisualSvg';
import { playCorrectAnswerChime, useVoiceRecognition } from '../hooks/useSpeech';

const POSITIVE_HEADLINES = [
  'Nice work! You nailed that recall step.',
  'Great recall! That pathway is getting stronger.',
  'Well done! You locked in this concept.',
];

interface CourseQuizPageProps {
  course: CourseWorkspace;
  quietMode: boolean;
  soundEffects: boolean;
  onToggleSoundEffects: () => void;
  onSelectOption: (qId: string, idx: number) => void;
  onClearOption: (qId: string) => void;
  onResetQuiz: () => void;
  onSpeakQuestion: (id: string, text: string) => void;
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
  onSpeakQuestion,
  onGoToStudy,
  onGoToPlan,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    setCurrentIdx(0);
  }, [course.id, course.analysis]);

  const quiz = course.analysis?.quiz ?? [];
  const total = quiz.length;
  const safeIdx = Math.min(currentIdx, Math.max(0, total - 1));
  const currentQ = quiz[safeIdx];

  const handleChooseOption = (questionId: string, optionIdx: number, correctIdx: number) => {
    onSelectOption(questionId, optionIdx);
    if (optionIdx === correctIdx && !quietMode && soundEffects) {
      playCorrectAnswerChime();
    }
  };

  // Allow speaking "Option A / B / C" or "Next" directly on the Quiz page
  const quizVoice = useVoiceRecognition((spoken) => {
    if (!currentQ) return;
    const lower = spoken.toLowerCase().trim();
    if (/\b(next|next\s+question|continue)\b/i.test(lower)) {
      if (safeIdx < total - 1) setCurrentIdx((i) => Math.min(total - 1, i + 1));
      return;
    }
    if (/\b(try\s+again|retry|clear)\b/i.test(lower)) {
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
          Upload a .pdf, .txt, or .md file in <strong>{course.code}</strong> to generate an illustrated active-recall check.
        </p>
        <button type="button" className="btn btn-primary" onClick={onGoToStudy}>
          <FileUp size={16} aria-hidden="true" />
          <span>Upload Study File</span>
        </button>
      </section>
    );
  }

  const picked = course.quizSelections[currentQ.id];
  const hasPicked = typeof picked === 'number';
  const isCorrect = hasPicked && picked === currentQ.correctIndex;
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
              const doneCorrect = typeof ans === 'number' && ans === item.correctIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`step-dot ${idx === safeIdx ? 'active' : doneCorrect ? 'answered' : ''}`}
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${idx + 1}`}
                  aria-current={idx === safeIdx ? 'step' : undefined}
                >
                  {doneCorrect && idx !== safeIdx ? <Check size={14} aria-hidden="true" /> : idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
          {/* Sound Effect Chime Toggle */}
          <button
            type="button"
            className={`icon-btn ${soundActive ? '' : 'active'}`}
            onClick={onToggleSoundEffects}
            disabled={quietMode}
            aria-pressed={soundActive}
            aria-label={soundActive ? 'Gentle chime ON — tap to mute' : 'Gentle chime OFF — tap to enable'}
            title={quietMode ? 'Muted by Quiet Mode' : soundActive ? 'Chime: ON' : 'Chime: OFF'}
          >
            {soundActive ? <Bell size={16} aria-hidden="true" /> : <BellOff size={16} aria-hidden="true" />}
          </button>

          {/* Voice Answer Mic */}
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
              aria-label={quizVoice.listening ? 'Stop voice answer' : 'Speak your answer (Option A, B, or C)'}
              title='Speak "Option A", "B", or "C"'
            >
              {quizVoice.listening ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
            </button>
          )}

          {/* Read Question Aloud */}
          <button
            type="button"
            className="icon-btn"
            disabled={quietMode}
            onClick={() =>
              onSpeakQuestion(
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

          {/* Reset Quiz */}
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              onResetQuiz();
              setCurrentIdx(0);
            }}
            aria-label="Restart quiz"
            title="Restart"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {quizVoice.listening && (
        <div className="status-pill active" style={{ alignSelf: 'flex-start' }} role="status">
          <span>Listening… Say &ldquo;Option A&rdquo;, &ldquo;Option B&rdquo;, or &ldquo;Option C&rdquo;</span>
        </div>
      )}

      {/* Illustrated 1-Question Active-Recall Card */}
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

        {/* Pop-Out Positive Feedback Card on Correct Answer */}
        {hasPicked && isCorrect && (
          <div className="quiz-popout-card" role="status" aria-live="polite">
            <div className="quiz-popout-head">
              <Sparkles size={19} color="#0F766E" aria-hidden="true" />
              <span>{POSITIVE_HEADLINES[safeIdx % POSITIVE_HEADLINES.length]}</span>
            </div>
            <p style={{ margin: 0, color: '#1E293B', fontSize: '0.96em' }}>
              {currentQ.supportiveExplanation}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
              {safeIdx < total - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
                >
                  <span>Next Question</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onGoToPlan}
                >
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Open Day 1–14 Study Plan</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Supportive, Low-Pressure Hint + Try Again on Incorrect Answer */}
        {hasPicked && !isCorrect && (
          <div className="quiz-gentle-card" role="status" aria-live="polite">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <Lightbulb size={19} color="#854D0E" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span style={{ fontSize: '0.96em' }}>{currentQ.gentleHint}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onClearOption(currentQ.id)}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Try Again</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Step Navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          className="btn btn-outline"
          disabled={safeIdx === 0}
          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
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
          onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
        >
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
