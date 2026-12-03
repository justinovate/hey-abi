import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  FileText,
  FileUp,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  AbiAnalysisResult,
  AccessibilitySettings,
  AttachedFile,
  SamplePreset,
} from '../types/abi';
import { SAMPLE_PRESETS } from '../data/samples';
import { ACCEPTED_UPLOAD_TYPES, processUploadedFile } from '../utils/fileExtractor';

interface ReadChunkPageProps {
  settings: AccessibilitySettings;
  onChangeSettings: (next: AccessibilitySettings) => void;
  inputText: string;
  onChangeText: (v: string) => void;
  attachedFile: AttachedFile | null;
  onFileUploaded: (file: AttachedFile) => void;
  onClearFile: () => void;
  activeSampleId: string | null;
  onLoadSample: (preset: SamplePreset) => void;
  onAnalyze: () => void;
  isBusy: boolean;
  analysis: AbiAnalysisResult | null;
  understoodChunks: Record<string, boolean>;
  onToggleDone: (id: string) => void;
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
}

export const ReadChunkPage: React.FC<ReadChunkPageProps> = ({
  settings,
  onChangeSettings,
  inputText,
  onChangeText,
  attachedFile,
  onFileUploaded,
  onClearFile,
  activeSampleId,
  onLoadSample,
  onAnalyze,
  isBusy,
  analysis,
  understoodChunks,
  onToggleDone,
  tts,
  onSpeakAll,
  onSpeakCard,
}) => {
  const [showPassagePanel, setShowPassagePanel] = useState(!analysis);
  const [isDragging, setIsDragging] = useState(false);
  const [extractingFile, setExtractingFile] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleIncomingFile = async (file: File | undefined) => {
    if (!file) return;
    setExtractingFile(true);
    try {
      const processed = await processUploadedFile(file);
      onFileUploaded(processed);
      setShowPassagePanel(false);
    } finally {
      setExtractingFile(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleIncomingFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleIncomingFile(file);
  };

  return (
    <div
      className={`read-drop-zone ${isDragging ? 'dragging' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPTED_UPLOAD_TYPES}
        onChange={handleFileChange}
        style={{ display: 'none' }}
        aria-label="Upload study file"
      />

      {/* Clean Action Strip: Upload File, Load Passage, Listen All */}
      <div className="comfort-strip" role="toolbar" aria-label="Read and Chunk actions">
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
                className="btn btn-soft btn-sm"
                onClick={() => fileRef.current?.click()}
                disabled={isBusy || extractingFile}
              >
                {extractingFile ? (
                  <Loader2 size={14} aria-hidden="true" />
                ) : (
                  <FileUp size={14} aria-hidden="true" />
                )}
                <span>{extractingFile ? 'Reading File…' : 'Upload File'}</span>
              </button>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowPassagePanel((v) => !v)}
                aria-expanded={showPassagePanel}
              >
                {showPassagePanel ? (
                  <ChevronUp size={14} aria-hidden="true" />
                ) : (
                  <ChevronDown size={14} aria-hidden="true" />
                )}
                <span>Load Passage</span>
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
                  style={{ width: 30, height: 30 }}
                  onClick={tts.togglePause}
                  aria-label={tts.paused ? 'Resume' : 'Pause'}
                >
                  {tts.paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 30, height: 30 }}
                  onClick={tts.stop}
                  aria-label="Stop"
                >
                  <Square size={12} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!analysis}
                onClick={onSpeakAll}
              >
                <Volume2 size={14} aria-hidden="true" />
                <span>Listen All</span>
              </button>
            ))}
        </div>
      </div>

      {/* Clean Uploaded File Preview Bar */}
      {attachedFile && !settings.calmReadingMode && (
        <div className="file-preview-bar" role="status">
          {attachedFile.kind === 'image' && attachedFile.dataUrl ? (
            <img src={attachedFile.dataUrl} alt={attachedFile.name} className="thumb-img" />
          ) : (
            <span className="file-preview-icon" aria-hidden="true">
              {attachedFile.kind === 'image' ? <ImageIcon size={18} /> : <FileText size={18} />}
            </span>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {attachedFile.name}
            </div>
            <div style={{ fontSize: 12, color: '#475569' }}>
              {attachedFile.sizeKb} KB &middot;{' '}
              {attachedFile.extractedText
                ? 'Text extracted into cards'
                : attachedFile.kind === 'pdf'
                  ? 'PDF ready for Gemini / local review'
                  : 'Image ready for Gemini Vision / local review'}
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 30, height: 30 }}
            onClick={onClearFile}
            aria-label="Remove uploaded file"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Collapsible Load Passage Selector */}
      {!settings.calmReadingMode && showPassagePanel && (
        <section className="page-card" aria-label="Load or paste study passage">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <button
              type="button"
              className={`preset-btn ${activeSampleId === SAMPLE_PRESETS[0].id ? 'active' : ''}`}
              onClick={() => {
                onLoadSample(SAMPLE_PRESETS[0]);
                setShowPassagePanel(false);
              }}
              disabled={isBusy}
            >
              <span className="preset-icon" aria-hidden="true">
                <MessageCircle size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Taglish Notes</div>
                <div style={{ fontSize: 11.5, color: '#475569' }}>Sample passage</div>
              </div>
            </button>

            <button
              type="button"
              className={`preset-btn ${activeSampleId === SAMPLE_PRESETS[1].id ? 'active' : ''}`}
              onClick={() => {
                onLoadSample(SAMPLE_PRESETS[1]);
                setShowPassagePanel(false);
              }}
              disabled={isBusy}
            >
              <span className="preset-icon" aria-hidden="true">
                <BookOpen size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Study Passage</div>
                <div style={{ fontSize: 11.5, color: '#475569' }}>Sample passage</div>
              </div>
            </button>
          </div>

          <textarea
            className="notes-textarea readable-surface"
            value={inputText}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder="Paste notes here, or drop a .txt, .md, .pdf, .docx, .csv, or image file anywhere on this page…"
            aria-label="Study passage"
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isBusy || (!inputText.trim() && !attachedFile)}
              onClick={() => {
                onAnalyze();
                setShowPassagePanel(false);
              }}
            >
              {isBusy ? <Loader2 size={15} aria-hidden="true" /> : <Layers size={15} aria-hidden="true" />}
              <span>{isBusy ? 'Chunking…' : 'Simplify & Chunk'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Clean, Scannable Chunked Study Cards */}
      {analysis ? (
        <section className="page-card" aria-label="Chunked study cards">
          <h1 className="page-title">{analysis.title}</h1>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {analysis.chunks.map((chunk, idx) => {
              const isDone = Boolean(understoodChunks[chunk.id]);
              const isSpeaking = tts.activeSegmentId === chunk.id;
              return (
                <article
                  key={chunk.id}
                  className={`concept-card readable-surface ${isSpeaking ? 'speaking' : ''} ${isDone ? 'done' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                      <span className="concept-badge">{idx + 1}</span>
                      <strong style={{ fontSize: '1.02em', color: '#1E293B' }}>{chunk.title}</strong>
                    </div>

                    <div style={{ display: 'inline-flex', gap: 8 }}>
                      <button
                        type="button"
                        className={`icon-btn ${isSpeaking ? 'active' : ''}`}
                        onClick={() => onSpeakCard(chunk.id, `${chunk.title}. ${chunk.summary}`)}
                        aria-label={`Listen to card ${idx + 1}`}
                        title="Listen"
                      >
                        <Volume2 size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`icon-btn ${isDone ? 'active' : ''}`}
                        onClick={() => onToggleDone(chunk.id)}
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
      ) : (
        <section className="page-card" style={{ alignItems: 'center', textAlign: 'center', padding: '44px 24px' }}>
          <FileUp size={30} color="#0F766E" aria-hidden="true" />
          <h1 className="page-title">Upload or Load a Passage</h1>
          <div style={{ display: 'inline-flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
              <FileUp size={15} aria-hidden="true" />
              <span>Upload File</span>
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setShowPassagePanel(true)}>
              <span>Load Passage</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
