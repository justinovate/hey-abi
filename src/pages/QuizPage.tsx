import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { AbiAnalysisResult } from '../types/abi';

interface QuizPageProps {
  analysis: AbiAnalysisResult | null;
  quizSelections: Record<string, number>;
  onSelectOption: (qId: string, idx: number) => void;
  onResetQuiz: () => void;
  onSpeakQuestion: (id: string, text: string) => void;
  onGoToRead: () => void;
}

export const QuizPage: React.FC<QuizPageProps> = ({
  analysis,
  quizSelections,
  onSelectOption,
  onResetQuiz,
  onSpeakQuestion,
  onGoToRead,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    setCurrentIdx(0);
  }, [analysis]);

  if (!analysis || analysis.quiz.length === 0) {
    return (
      <section className="page-card" style={{ alignItems: 'center', textAlign: 'center', padding: '48px 24px' }}>
        <CheckCircle2 size={34} color="#0F766E" aria-hidden="true" />
        <h1 className="page-title">Quick Check</h1>
        <button type="button" className="btn btn-primary" onClick={onGoToRead}>
          Load a Passage First
        </button>
      </section>
    );
  }

  const total = analysis.quiz.length;
  const safeIdx = Math.min(currentIdx, total - 1);
  const q = analysis.quiz[safeIdx];
  const picked = quizSelections[q.id];
  const hasPicked = typeof picked === 'number';
  const isCorrect = hasPicked && picked === q.correctIndex;

  return (
    <section className="page-card" aria-label="Active-Recall Quiz">
      <div className="page-head">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h1 className="page-title">
            <CheckCircle2 size={20} color="#0F766E" aria-hidden="true" />
            <span>Quick Check</span>
          </h1>

          <div className="step-dots" role="group" aria-label="Question steps">
            {analysis.quiz.map((item, idx) => {
              const answered = typeof quizSelections[item.id] === 'number';
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`step-dot ${idx === safeIdx ? 'active' : answered ? 'answered' : ''}`}
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${idx + 1}`}
                  aria-current={idx === safeIdx ? 'step' : undefined}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'inline-flex', gap: 7 }}>
          <button
            type="button"
            className="icon-btn"
            onClick={() =>
              onSpeakQuestion(
                q.id,
                `Question ${safeIdx + 1}: ${q.question}. ${q.options
                  .map((o, i) => `Option ${i + 1}: ${o}`)
                  .join('. ')}`
              )
            }
            aria-label="Read question aloud"
            title="Listen"
          >
            <Volume2 size={16} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              onResetQuiz();
              setCurrentIdx(0);
            }}
            aria-label="Reset quiz"
            title="Retry"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 1 Question at a Time */}
      <div className="quiz-box readable-surface">
        <strong style={{ fontSize: '1.05em', color: '#1E293B' }}>{q.question}</strong>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {q.options.map((opt, idx) => {
            const chosen = picked === idx;
            const cls =
              chosen && idx === q.correctIndex
                ? 'quiz-opt correct'
                : chosen
                  ? 'quiz-opt hint'
                  : 'quiz-opt';

            return (
              <button
                key={idx}
                type="button"
                className={cls}
                onClick={() => onSelectOption(q.id, idx)}
              >
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    background: chosen && idx === q.correctIndex ? '#0F766E' : '#F4F8F8',
                    color: chosen && idx === q.correctIndex ? '#FFFFFF' : '#475569',
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {chosen && idx === q.correctIndex ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    String.fromCharCode(65 + idx)
                  )}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {hasPicked && (
          <div className={`quiz-feedback ${isCorrect ? 'positive' : 'gentle'}`} role="status">
            {isCorrect ? (
              <CheckCircle2 size={18} color="#0F766E" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            ) : (
              <Lightbulb size={18} color="#854D0E" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            )}
            <span>{isCorrect ? q.supportiveExplanation : q.gentleHint}</span>
          </div>
        )}
      </div>

      {/* Prev / Next */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={safeIdx === 0}
          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
        >
          <ChevronLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </button>

        <span style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>
          {safeIdx + 1} / {total}
        </span>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={safeIdx >= total - 1}
          onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
        >
          <span>Next</span>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
