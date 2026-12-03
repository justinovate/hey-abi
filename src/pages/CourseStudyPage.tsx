import React, { useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  EyeOff,
  FileText,
  FileUp,
  FolderOpen,
  Layers,
  Loader2,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AccessibilitySettings, AttachedFile, CourseWorkspace } from '../types/abi';
import { ProceedPromptCard } from '../components/ProceedPromptCard';
import { processUploadedFile } from '../utils/fileExtractor';
import { isProceedIntent, isStayIntent, useVoiceRecognition } from '../hooks/useSpeech';

const COURSE_UPLOAD_ACCEPT = '.pdf,.docx,.pptx,.txt,.md';

interface CourseStudyPageProps {
  course: CourseWorkspace;
  settings: AccessibilitySettings;
  onChangeSettings: (next: AccessibilitySettings) => void;
  onSwitchCourse: () => void;
  onChangeText: (val: string) => void;
  onFileUploaded: (file: AttachedFile) => void;
  onClearFile: () => void;
  onAnalyzeText: () => void;
  isBusy: boolean;
  onToggleChunkDone: (chunkId: string) => void;
  onToggleMicroStep: (stepId: string) => void;
  tts: {
    supported: boolean;
    speaking: boolean;
    paused: boolean;
    activeSegmentId: string | null;
    togglePause: () => void;
    stop: () => void;
  };
  onSpeakAll: () => void;
  onSpeakCard: (id: string, text: string) => void;
  proceedNotice: string | null;
  onProceedToQuiz: () => void;
  onDismissProceed: () => void;
}

export const CourseStudyPage: React.FC<CourseStudyPageProps> = ({
  course,
  settings,
  onChangeSettings,
  onSwitchCourse,
  onChangeText,
  onFileUploaded,
  onClearFile,
  onAnalyzeText,
  isBusy,
  onToggleChunkDone,
  onToggleMicroStep,
  tts,
  onSpeakAll,
  onSpeakCard,
  proceedNotice,
  onProceedToQuiz,
  onDismissProceed,
}) => {
  const [showPaste, setShowPaste] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const replyVoice = useVoiceRecognition((spoken) => {
    if (/\b(listen|read\s*aloud|play|speak)\b/i.test(spoken)) {
      onSpeakAll();
    } else if (isProceedIntent(spoken)) {
      onProceedToQuiz();
    } else if (isStayIntent(spoken)) {
      onDismissProceed();
    }
  });

  const handleIncoming = async (file: File | undefined) => {
    if (!file) return;
    setReadingFile(true);
    try {
      const processed = await processUploadedFile(file);
      onFileUploaded(processed);
      setShowPaste(false);
    } finally {
      setReadingFile(false);
    }
  };

  return (
    <div
      className={`read-drop-zone ${isDragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleIncoming(e.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={fileRef}
        type="file"
        accept={COURSE_UPLOAD_ACCEPT}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          void handleIncoming(f);
        }}
        style={{ display: 'none' }}
        aria-label="Upload PDF, DOCX, PPTX, TXT, or MD study file"
      />

      {/* Clean Course Action Strip */}
      <div className="comfort-strip" role="toolbar" aria-label="Course workspace actions">
        <div className="comfort-group">
          {settings.calmReadingMode ? (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => onChangeSettings({ ...settings, calmReadingMode: false })}
            >
              <EyeOff size={14} aria-hidden="true" />
              <span>Exit Calm Mode</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => fileRef.current?.click()}
                disabled={isBusy || readingFile}
              >
                {readingFile ? <Loader2 size={14} aria-hidden="true" /> : <FileUp size={14} aria-hidden="true" />}
                <span>{readingFile ? 'Reading…' : 'Upload File'}</span>
              </button>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowPaste((v) => !v)}
                aria-expanded={showPaste}
              >
                {showPaste ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                <span>Paste Notes</span>
              </button>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={onSwitchCourse}
              >
                <FolderOpen size={14} aria-hidden="true" />
                <span>{course.code}</span>
              </button>
            </>
          )}
        </div>

        <div className="comfort-group">
          {tts.supported &&
            (tts.speaking ? (
              <div className="tts-pill">
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={tts.togglePause}
                  aria-label={tts.paused ? 'Resume' : 'Pause'}
                >
                  {tts.paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={tts.stop}
                  aria-label="Stop"
                >
                  <Square size={12} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                disabled={!course.analysis || settings.quietMode}
                onClick={onSpeakAll}
                title={settings.quietMode ? 'Quiet Mode is ON' : 'Listen All'}
              >
                {settings.quietMode ? (
                  <VolumeX size={14} aria-hidden="true" />
                ) : (
                  <Volume2 size={14} aria-hidden="true" />
                )}
                <span>{settings.quietMode ? 'Quiet Mode' : 'Listen All'}</span>
              </button>
            ))}
        </div>
      </div>

      {/* Minimal File Pill: Clean Filename + Remove Button Only */}
      {course.attachedFile && !settings.calmReadingMode && (
        <div className="file-preview-bar" role="status">
          <span className="file-preview-icon" aria-hidden="true">
            <FileText size={18} />
          </span>
          <div
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: 14,
              fontWeight: 700,
              color: '#1E293B',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {course.attachedFile.name}
          </div>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 36, height: 36 }}
            onClick={onClearFile}
            aria-label="Remove file"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Optional Empty Paste Area */}
      {!settings.calmReadingMode && showPaste && (
        <section className="page-card" aria-label="Paste study notes">
          <textarea
            className="notes-textarea readable-surface"
            value={course.inputText}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={`Paste ${course.code} notes here…`}
            aria-label="Course study notes"
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isBusy || (!course.inputText.trim() && !course.attachedFile)}
              onClick={() => {
                onAnalyzeText();
                setShowPaste(false);
              }}
            >
              {isBusy ? <Loader2 size={15} aria-hidden="true" /> : <Layers size={15} aria-hidden="true" />}
              <span>{isBusy ? 'Organizing…' : 'Create Study Cards'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Guided Step-by-Step "Proceed?" Card */}
      {proceedNotice && course.analysis && (
        <ProceedPromptCard
          headline={proceedNotice}
          question="Would you like to listen now or proceed to the quiz?"
          listenLabel="Listen Now"
          onListenNow={onSpeakAll}
          listenDisabled={settings.quietMode}
          nextLabel="Proceed to Quiz"
          onProceed={onProceedToQuiz}
          onPauseStay={onDismissProceed}
          showVoiceReply={replyVoice.supported}
          voiceListening={replyVoice.listening}
          onToggleVoiceReply={() =>
            replyVoice.listening
              ? replyVoice.stopListening()
              : replyVoice.startListening({ silent: false, continuous: false })
          }
        />
      )}

      {/* Study Workspace OR Clean Empty State */}
      {course.analysis ? (
        <>
          {/* Clean Header Card: Document Title + Listen All Speaker Button Only */}
          <section className="page-card" aria-label="Study document title">
            <div className="page-head">
              <h1 className="page-title">{course.analysis.title}</h1>
              <button
                type="button"
                className="icon-btn"
                disabled={settings.quietMode}
                onClick={onSpeakAll}
                aria-label="Listen to all study cards"
                title={settings.quietMode ? 'Quiet Mode ON' : 'Listen All'}
              >
                {settings.quietMode ? (
                  <VolumeX size={17} aria-hidden="true" />
                ) : (
                  <Volume2 size={17} aria-hidden="true" />
                )}
              </button>
            </div>
          </section>

          {/* Clean, Uncluttered Study Cards (No Decorative Left Icon Boxes) */}
          <section className="page-card" aria-label="Study cards">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {course.analysis.chunks.map((chunk, idx) => {
                const isDone = Boolean(course.understoodChunks[chunk.id]);
                const isSpeaking = tts.activeSegmentId === chunk.id;
                return (
                  <article
                    key={chunk.id}
                    className={`concept-card readable-surface ${isSpeaking ? 'speaking' : ''} ${isDone ? 'done' : ''}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span className="concept-badge">{idx + 1}</span>
                        <strong style={{ fontSize: '1.02em', color: '#1E293B' }}>{chunk.title}</strong>
                      </div>

                      <div style={{ display: 'inline-flex', gap: 8, flexShrink: 0 }}>
                        <button
                          type="button"
                          className={`icon-btn ${isSpeaking ? 'active' : ''}`}
                          disabled={settings.quietMode}
                          onClick={() => onSpeakCard(chunk.id, `${chunk.title}. ${chunk.summary}`)}
                          aria-label={`Listen to card ${idx + 1}`}
                          title={settings.quietMode ? 'Quiet Mode ON' : 'Listen'}
                        >
                          <Volume2 size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={`icon-btn ${isDone ? 'active' : ''}`}
                          onClick={() => onToggleChunkDone(chunk.id)}
                          aria-pressed={isDone}
                          aria-label={`Mark card ${idx + 1} done`}
                          title="Done"
                        >
                          <Check size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p style={{ margin: 0, color: '#1E293B' }}>{chunk.summary}</p>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Automatic 3-Step Micro-Actions */}
          {!settings.calmReadingMode && (
            <section className="page-card" aria-label="3-Step Micro-Actions">
              <strong style={{ fontSize: 16, color: '#1E293B' }}>3-Step Micro-Actions</strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {course.microSteps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    className={`sync-item ${step.done ? 'selected' : ''}`}
                    onClick={() => onToggleMicroStep(step.id)}
                    aria-pressed={step.done}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
                      {step.done ? (
                        <CheckSquare size={18} color="#0F766E" aria-hidden="true" />
                      ) : (
                        <span className="concept-badge">{step.stepNumber}</span>
                      )}
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          textDecoration: step.done ? 'line-through' : 'none',
                          color: step.done ? '#64748B' : '#1E293B',
                        }}
                      >
                        {step.label}
                      </span>
                    </div>
                    <span className="term-chip">{step.minutes} min</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <section
          className="page-card"
          style={{ alignItems: 'center', textAlign: 'center', padding: '52px 24px', gap: 14 }}
        >
          <span className="file-preview-icon" style={{ width: 56, height: 56, borderRadius: 16 }} aria-hidden="true">
            <FileUp size={26} />
          </span>
          <h1 className="page-title" style={{ justifyContent: 'center' }}>
            {course.code} Workspace
          </h1>
          <p style={{ margin: 0, fontSize: 14.5, color: '#475569', maxWidth: '42ch' }}>
            Drop or upload a <strong>.pdf</strong>, <strong>.docx</strong>, <strong>.pptx</strong>, <strong>.txt</strong>, or <strong>.md</strong> file to organize clean study cards and active-recall quizzes.
          </p>
          <div style={{ display: 'inline-flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
            <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
              <FileUp size={15} aria-hidden="true" />
              <span>Upload File</span>
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setShowPaste(true)}>
              <span>Paste Notes</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
