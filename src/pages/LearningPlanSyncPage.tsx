import React, { useState } from 'react';
import {
  BellRing,
  Calendar,
  Check,
  CheckSquare,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Laptop,
  Loader2,
  Notebook,
  Presentation,
  Smartphone,
  Tablet,
  TrendingUp,
} from 'lucide-react';
import {
  CourseWorkspace,
  DriveConfig,
  ExportFormat,
  SyncTargetApp,
} from '../types/abi';
import {
  exportForAppleReminders,
  exportForCanvasLms,
  exportForNotion,
  milestonesToCalendarDrafts,
  syncToGoogleCalendar,
} from '../utils/appSyncHelpers';
import { downloadFile, generateIcsContent } from '../utils/exportHelpers';
import {
  generateStudyDocx,
  generateStudyPdf,
  generateStudyPptx,
  triggerBlobDownload,
} from '../utils/documentGenerators';
import { triggerConnectorWebhook, uploadFileToDriveFolder } from '../engine/apiClient';
import { ProceedPromptCard } from '../components/ProceedPromptCard';
import { isProceedIntent, isStayIntent, useVoiceRecognition } from '../hooks/useSpeech';

interface LearningPlanSyncPageProps {
  course: CourseWorkspace;
  driveConfig: DriveConfig;
  onToggleMilestone: (milestoneId: string) => void;
  onToggleMicroStep: (stepId: string) => void;
  onSpeakPrompt: (text: string) => void;
  onGoHome: () => void;
  onRecordSync: (
    type: 'calendar' | 'canvas' | 'notion' | 'reminders' | 'drive' | 'export',
    title: string,
    method: string
  ) => void;
}

const SYNC_APPS: Array<{
  id: SyncTargetApp;
  label: string;
  hint: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'google-calendar',
    label: 'Google Calendar',
    hint: 'Pre-filled event + .ics',
    icon: <Calendar size={18} aria-hidden="true" />,
  },
  {
    id: 'canvas-lms',
    label: 'Canvas LMS',
    hint: 'Canvas .ics feed & hook',
    icon: <GraduationCap size={18} aria-hidden="true" />,
  },
  {
    id: 'notion',
    label: 'Notion',
    hint: 'Markdown checklist & table',
    icon: <Notebook size={18} aria-hidden="true" />,
  },
  {
    id: 'apple-reminders',
    label: 'Apple Reminders',
    hint: 'iOS/Mac VTODO reminders',
    icon: <BellRing size={18} aria-hidden="true" />,
  },
];

export const LearningPlanSyncPage: React.FC<LearningPlanSyncPageProps> = ({
  course,
  driveConfig,
  onToggleMilestone,
  onToggleMicroStep,
  onSpeakPrompt,
  onGoHome,
  onRecordSync,
}) => {
  const [selectedApp, setSelectedApp] = useState<SyncTargetApp>('google-calendar');
  const [selectedMilestoneIdx, setSelectedMilestoneIdx] = useState(0);
  const [syncConfirmed, setSyncConfirmed] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const [packFormat, setPackFormat] = useState<ExportFormat>('pdf');
  const [packConfirmed, setPackConfirmed] = useState(false);
  const [packBusy, setPackBusy] = useState(false);
  const [packFeedback, setPackFeedback] = useState<string | null>(null);
  const [proceedHeadline, setProceedHeadline] = useState<string | null>(null);

  const replyVoice = useVoiceRecognition((spoken) => {
    if (isProceedIntent(spoken)) onGoHome();
    else if (isStayIntent(spoken)) setProceedHeadline(null);
  });

  const completedCount = course.milestones.filter((m) => m.completed).length;

  // Compute Ebbinghaus Forgetting Curve vs Spaced Retention coordinates (Day 1, 3, 7, 14)
  const chartW = 540;
  const chartH = 175;
  const padX = 38;
  const padY = 20;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;

  const dayX = (day: number) => padX + ((day - 1) / 13) * plotW;
  const pctY = (pct: number) => padY + plotH - (pct / 100) * plotH;

  // Unreviewed Ebbinghaus decay curve (dashed slate)
  const decayPts = [
    { d: 1, p: 92 },
    { d: 3, p: 52 },
    { d: 7, p: 31 },
    { d: 14, p: 18 },
  ];
  const decayPath = decayPts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${dayX(pt.d).toFixed(1)} ${pctY(pt.p).toFixed(1)}`)
    .join(' ');

  // Spaced-review retention curve boosted by completed milestones
  const spacedPts = course.milestones.map((m, idx) => {
    const baseTarget = [90, 86, 89, 94][idx] || 88;
    const uncompletedEstimate = [85, 68, 60, 56][idx] || 65;
    const pct = m.completed ? baseTarget : uncompletedEstimate;
    return { m, x: dayX(m.dayOffset), y: pctY(pct), pct };
  });

  const spacedPath = spacedPts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const handleConfirmAppSync = async () => {
    setSyncBusy(true);
    setSyncFeedback(null);
    try {
      if (selectedApp === 'google-calendar') {
        const title = syncToGoogleCalendar(course, selectedMilestoneIdx);
        onRecordSync('calendar', title, 'Google Calendar');
        setSyncFeedback('Opened your pre-filled Google Calendar session.');
        setProceedHeadline('Awesome! Your study session is ready in Google Calendar.');
        onSpeakPrompt('Awesome! Your study session is ready in Google Calendar. Would you like to proceed to the next step?');
      } else if (selectedApp === 'canvas-lms') {
        const file = exportForCanvasLms(course);
        if (driveConfig.webhookUrl.trim()) {
          await triggerConnectorWebhook(driveConfig.webhookUrl, {
            target: 'canvas-lms',
            courseCode: course.code,
            milestones: course.milestones,
            microSteps: course.microSteps,
          });
        }
        onRecordSync('canvas', file, 'Canvas LMS (.ics)');
        setSyncFeedback(`Saved your Canvas LMS schedule (${file}).`);
        setProceedHeadline('Nice work! Your Canvas LMS schedule is ready.');
        onSpeakPrompt('Nice work! Your Canvas schedule is ready. Would you like to proceed to the next step?');
      } else if (selectedApp === 'notion') {
        const file = await exportForNotion(course);
        if (driveConfig.webhookUrl.trim()) {
          await triggerConnectorWebhook(driveConfig.webhookUrl, {
            target: 'notion',
            courseCode: course.code,
            milestones: course.milestones,
            microSteps: course.microSteps,
          });
        }
        onRecordSync('notion', file, 'Notion Markdown');
        setSyncFeedback('Copied Notion checklist & saved your .md import.');
        setProceedHeadline('Awesome! Your Notion study plan is copied and ready.');
        onSpeakPrompt('Awesome! Your Notion study plan is ready. Would you like to proceed to the next step?');
      } else if (selectedApp === 'apple-reminders') {
        const file = await exportForAppleReminders(course);
        onRecordSync('reminders', file, 'Apple Reminders (.ics)');
        setSyncFeedback('Saved Apple Reminders file & copied your iOS checklist.');
        setProceedHeadline('All set! Your Apple Reminders are ready across devices.');
        onSpeakPrompt('All set! Your Apple Reminders are ready. Would you like to proceed to the next step?');
      }
      setSyncConfirmed(false);
    } finally {
      setSyncBusy(false);
    }
  };

  const handleDownloadAllCalendarIcs = () => {
    const drafts = milestonesToCalendarDrafts(course);
    downloadFile(
      `${course.code.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-day1-14.ics`,
      generateIcsContent(drafts),
      'text/calendar;charset=utf-8'
    );
    onRecordSync('calendar', `${course.code} Day 1–14`, 'All .ics');
    setSyncFeedback('Downloaded Day 1, 3, 7, and 14 .ics bundle.');
  };

  const handleExportStudyPack = async () => {
    if (!course.analysis) return;
    setPackBusy(true);
    setPackFeedback(null);
    try {
      const scheduleItems = course.milestones.map((m) => ({
        id: m.id,
        title: `${course.code}: ${m.label}`,
        startIso: m.startIso,
        endIso: m.endIso,
        timeLabel: m.dateLabel,
        stage:
          m.dayOffset === 1
            ? ('Day 1 · Initial' as const)
            : m.dayOffset === 3
              ? ('Day 3 · Reinforce' as const)
              : m.dayOffset === 7
                ? ('Day 7 · Consolidate' as const)
                : ('Day 14 · Mastered' as const),
        notes: m.nudge,
      }));
      const curvePts = course.milestones
        .filter((m) => m.completed)
        .map((m) => ({
          id: m.id,
          topic: course.analysis!.title,
          dateIso: m.startIso,
          dateLabel: `Day ${m.dayOffset}`,
          recallScore: 90,
          stage: 'Day 3 · Reinforce' as const,
          chunksCompleted: Object.values(course.understoodChunks).filter(Boolean).length,
        }));

      const artifact =
        packFormat === 'pdf'
          ? await generateStudyPdf(course.analysis, scheduleItems, curvePts)
          : packFormat === 'pptx'
            ? await generateStudyPptx(course.analysis, scheduleItems, curvePts)
            : await generateStudyDocx(course.analysis, scheduleItems, curvePts);

      const res = await uploadFileToDriveFolder({
        fileName: artifact.fileName,
        mimeType: artifact.mimeType,
        base64Data: artifact.base64,
        confirmedByLearner: true,
        config: driveConfig,
      });

      triggerBlobDownload(artifact.blob, artifact.fileName);
      onRecordSync('drive', artifact.fileName, `${packFormat.toUpperCase()} Pack`);
      const msg =
        res.mode === 'google-drive-api'
          ? `Awesome! Saved "${artifact.fileName}" directly to ${driveConfig.folderName}.`
          : `Using local study mode so we can keep right moving — saved "${artifact.fileName}"!`;
      setPackFeedback(msg);
      setProceedHeadline(msg);
      onSpeakPrompt(`${msg} Would you like to proceed to the next step?`);
      setPackConfirmed(false);
    } finally {
      setPackBusy(false);
    }
  };

  return (
    <>
      {proceedHeadline && (
        <ProceedPromptCard
          headline={proceedHeadline}
          question="Would you like to proceed to the next step?"
          nextLabel="Proceed to Voice Home"
          onProceed={onGoHome}
          onPauseStay={() => setProceedHeadline(null)}
          showVoiceReply={replyVoice.supported}
          voiceListening={replyVoice.listening}
          onToggleVoiceReply={() =>
            replyVoice.listening
              ? replyVoice.stopListening()
              : replyVoice.startListening({ silent: false, continuous: false })
          }
        />
      )}

      {/* 1. Ebbinghaus Forgetting Curve & Day 1, 3, 7, 14 Spaced Review Plan */}
      <section className="page-card" aria-label="Learning Curve Study Plan">
        <div className="page-head">
          <h1 className="page-title">
            <TrendingUp size={20} color="#0F766E" aria-hidden="true" />
            <span>{course.code} Learning Curve</span>
          </h1>
          <span className="concept-badge">
            {completedCount}/4 Reviews Done
          </span>
        </div>

        {/* SVG Forgetting Curve vs Spaced Retention Chart */}
        <div className="curve-chart-wrap">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            width="100%"
            height="175"
            role="img"
            aria-label="Ebbinghaus Forgetting Curve compared to Day 1, 3, 7, and 14 spaced review retention"
          >
            {[25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line
                  x1={padX}
                  y1={pctY(v)}
                  x2={chartW - padX}
                  y2={pctY(v)}
                  stroke="#CCFBF1"
                  strokeDasharray="4 4"
                />
                <text x={6} y={pctY(v) + 4} fontSize="10" fill="#64748B">
                  {v}%
                </text>
              </g>
            ))}

            {/* Unreviewed Ebbinghaus decay curve */}
            <path
              d={decayPath}
              fill="none"
              stroke="#94A3B8"
              strokeWidth="2"
              strokeDasharray="6 5"
            />

            {/* Spaced Review Retention Curve */}
            <path
              d={spacedPath}
              fill="none"
              stroke="#0F766E"
              strokeWidth="3"
              strokeLinecap="round"
            />

            {spacedPts.map(({ m, x, y }) => (
              <g key={m.id}>
                <circle
                  cx={x}
                  cy={y}
                  r="6.5"
                  fill={m.completed ? '#0F766E' : '#FFFFFF'}
                  stroke="#0F766E"
                  strokeWidth="2.5"
                />
                <text x={x} y={chartH - 3} fontSize="10.5" fontWeight="600" fill="#1E293B" textAnchor="middle">
                  Day {m.dayOffset}
                </text>
              </g>
            ))}
          </svg>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, fontSize: 11.5, color: '#475569', paddingBottom: 6 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 12, height: 3, background: '#0F766E', borderRadius: 2 }} />
              Spaced Review (Day 1, 3, 7, 14)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 12, height: 2, borderTop: '2px dashed #94A3B8' }} />
              Without Review
            </span>
          </div>
        </div>

        {/* Automated Day 1, 3, 7, 14 Nudges */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {course.milestones.map((m, idx) => (
            <div
              key={m.id}
              className={`sync-item ${idx === selectedMilestoneIdx ? 'selected' : ''}`}
              onClick={() => setSelectedMilestoneIdx(idx)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedMilestoneIdx(idx);
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: 1 }}>
                <button
                  type="button"
                  className={`icon-btn ${m.completed ? 'active' : ''}`}
                  style={{ width: 32, height: 32 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMilestone(m.id);
                  }}
                  aria-pressed={m.completed}
                  aria-label={`Mark ${m.label} complete`}
                >
                  <Check size={15} aria-hidden="true" />
                </button>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#1E293B' }}>
                    {m.label} &middot; <span style={{ color: '#0F766E' }}>{m.dateLabel}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#475569' }}>{m.nudge}</div>
                </div>
              </div>
              <span className="term-chip">{m.completed ? 'Reviewed' : `Day ${m.dayOffset}`}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Automatic 3-Step Micro-Actions */}
      <section className="page-card" aria-label="3-Step Micro-Actions">
        <strong style={{ fontSize: 16.5, color: '#1E293B' }}>3-Step Micro-Actions</strong>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {course.microSteps.map((step) => (
            <button
              key={step.id}
              type="button"
              className={`sync-item ${step.done ? 'selected' : ''}`}
              onClick={() => onToggleMicroStep(step.id)}
              aria-pressed={step.done}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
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

      {/* 3. Learner-Confirmed Multi-App Sync (Google Calendar, Canvas LMS, Notion, Apple Reminders) */}
      <section className="page-card" aria-label="Multi-App Sync">
        <div className="page-head">
          <strong style={{ fontSize: 17, color: '#1E293B' }}>Sync Reminders &amp; Plan</strong>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: '#475569', fontSize: 12 }}>
            <Laptop size={14} aria-hidden="true" />
            <Tablet size={14} aria-hidden="true" />
            <Smartphone size={14} aria-hidden="true" />
            <span>Cross-Device</span>
          </div>
        </div>

        <div className="app-sync-grid" role="radiogroup" aria-label="Choose app to sync">
          {SYNC_APPS.map((app) => {
            const active = selectedApp === app.id;
            return (
              <button
                key={app.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`preset-btn ${active ? 'active' : ''}`}
                onClick={() => {
                  setSelectedApp(app.id);
                  setSyncConfirmed(false);
                  setSyncFeedback(null);
                }}
              >
                <span className="preset-icon">{app.icon}</span>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#1E293B' }}>{app.label}</div>
                  <div style={{ fontSize: 11.5, color: '#475569' }}>{app.hint}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="confirm-box">
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={syncConfirmed}
              onChange={(e) => setSyncConfirmed(e.target.checked)}
              style={{ width: 17, height: 17, accentColor: '#0F766E' }}
            />
            <span>
              I confirm syncing <strong>{course.code}</strong> Day 1–14 reminders to{' '}
              <strong>{SYNC_APPS.find((a) => a.id === selectedApp)?.label}</strong>
            </span>
          </label>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!syncConfirmed || syncBusy}
              onClick={handleConfirmAppSync}
            >
              {syncBusy ? <Loader2 size={14} aria-hidden="true" /> : <ExternalLink size={14} aria-hidden="true" />}
              <span>Confirm &amp; Sync</span>
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!syncConfirmed}
              onClick={handleDownloadAllCalendarIcs}
            >
              <Download size={14} aria-hidden="true" />
              <span>All Day 1–14 (.ics)</span>
            </button>
          </div>

          {syncFeedback && (
            <div style={{ fontSize: 12.5, color: '#0F766E', fontWeight: 600 }} role="status">
              {syncFeedback}
            </div>
          )}
        </div>

        {/* Optional Study Pack Export (PDF / PPTX / DOCX) when file is uploaded */}
        {course.analysis && (
          <div className="confirm-box" style={{ background: '#F4F8F8' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 13.5 }}>Export Study Pack (.pdf / .pptx / .docx)</strong>
              <div className="seg-control">
                {(
                  [
                    { id: 'pdf', label: 'PDF', icon: <FileText size={12} /> },
                    { id: 'pptx', label: 'PPTX', icon: <Presentation size={12} /> },
                    { id: 'docx', label: 'DOCX', icon: <FileText size={12} /> },
                  ] as Array<{ id: ExportFormat; label: string; icon: React.ReactNode }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`seg-btn ${packFormat === f.id ? 'active' : ''}`}
                    onClick={() => {
                      setPackFormat(f.id);
                      setPackConfirmed(false);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={packConfirmed}
                onChange={(e) => setPackConfirmed(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: '#0F766E' }}
              />
              <span>Confirm saving .{packFormat} study pack</span>
            </label>

            <button
              type="button"
              className="btn btn-soft btn-sm"
              style={{ alignSelf: 'flex-start' }}
              disabled={!packConfirmed || packBusy}
              onClick={handleExportStudyPack}
            >
              {packBusy ? <Loader2 size={14} aria-hidden="true" /> : <CloudUpload size={14} aria-hidden="true" />}
              <span>Confirm &amp; Export .{packFormat}</span>
            </button>

            {packFeedback && (
              <div style={{ fontSize: 12.5, color: '#0F766E', fontWeight: 600 }} role="status">
                {packFeedback}
              </div>
            )}
          </div>
        )}

        {course.syncLog.length > 0 && (
          <div className="term-row" aria-label="Confirmed sync actions">
            {course.syncLog.slice(0, 5).map((item) => (
              <span key={item.id} className="concept-badge">
                <Check size={12} aria-hidden="true" />
                <span>
                  {item.method} · {item.timestamp}
                </span>
              </span>
            ))}
          </div>
        )}
      </section>
    </>
  );
};
