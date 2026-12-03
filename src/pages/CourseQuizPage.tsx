import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CourseWorkspace } from '../types/abi';
import { ConceptVisualSvg, pickVisualKind } from '../components/ConceptVisualSvg';

interface CourseQuizPageProps {
  course: CourseWorkspace;
  quietMode: boolean;
  onSelectOption: (qId: string, idx: number) => void;
  onResetQuiz: () => void;
  onSpeakQuestion: (id: string, text: string) => void;
  onGoToStudy: () => void;
}

export const CourseQuizPage: React.FC<CourseQuizPageProps> = ({
  course,
  quietMode,
  onSelectOption,
  onResetQuiz,
  onSpeakQuestion,
  onGoToStudy,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    setCurrentIdx(0);
  }, [course.id, course.analysis]);

  if (!course.analysis || course.analysis.quiz.length === 0) {
    return (
      <section className="page-card" style={{ alignItems: 'center', textAlign: 'center', padding: '52px 24px', gap: 14 }}>
        <CheckCircle2 size={32} color="#0F766E" aria-hidden="true" />
        <h1 className="page-title" style={{ justifyContent: 'center' }}>
          {course.code} Illustrated Quiz
        </h1>
        <p style={{ margin: 0, fontSize: 14.5, color: '#475569', maxWidth: '40ch' }}>
          Upload a .pdf, .txt, or .md file in <strong>{course.code}</strong> to generate an illustrated active-recall check.
        </p>
        <button type="button" className="btn btn-primary" onClick={onGoToStudy}>
          <FileUp size={15} aria-hidden="true" />
          <span>Upload Study File</span>
        </button>
      </section>
    );
  }

  const total = course.analysis.quiz.length;
  const safeIdx = Math.min(currentIdx, total - 1);
  const q = course.analysis.quiz[safeIdx];
  const picked = course.quizSelections[q.id];
  const hasPicked = typeof picked === 'number';
  const isCorrect = hasPicked && picked === q.correctIndex;
  const visualKind = q.visualKind || pickVisualKind(q.question, safeIdx);

  return (
    <section className="page-card" aria-label="Illustrated Active-Recall Quiz">
      <div className="page-head">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h1 className="page-title">
            <CheckCircle2 size={20} color="#0F766E" aria-hidden="true" />
            <span>{course.code} Quiz</span>
          </h1>

          <div className="step-dots" role="group" aria-label="Question steps">
            {course.analysis.quiz.map((item, idx) => {
              const answered = typeof course.quizSelections[item.id] === 'number';
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`step-dot ${idx === safeIdx ? 'active' : answered ? 'answered' : ''}`}
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${idx + 1}`}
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
            disabled={quietMode}
            onClick={() =>
              onSpeakQuestion(
                q.id,
                `Question ${safeIdx + 1}: ${q.question}. ${q.options
                  .map((o, i) => `Option ${i + 1}: ${o}`)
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
            }}
            aria-label="Reset quiz"
            title="Retry"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Illustrated 1-Question Card */}
      <div className="quiz-box readable-surface">
        <div className="dual-coding-row" style={{ alignItems: 'center' }}>
          <ConceptVisualSvg kind={visualKind} size={60} />
          <strong style={{ fontSize: '1.05em', color: '#1E293B', flex: 1 }}>{q.question}</strong>
        </div>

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
