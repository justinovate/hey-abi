import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarCheck2,
  Check,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
} from 'lucide-react';
import { AbiAnalysisResult, ConfirmedActionLog } from '../types/abi';
import {
  buildGoogleCalendarUrl,
  buildStudyGuideHtml,
  CalendarEventDraft,
  copyStudyGuideForGoogleDocs,
  downloadFile,
  generateIcsContent,
} from '../utils/exportHelpers';
import { triggerConnectorWebhook } from '../engine/apiClient';

interface GoogleSyncPageProps {
  analysis: AbiAnalysisResult | null;
  connectorUrl: string;
  focusedCard: 'calendar' | 'docs' | null;
  actionLog: ConfirmedActionLog[];
  onConfirmedAction: (type: 'calendar' | 'docs', title: string, method: string) => void;
  onGoToRead: () => void;
}

export const GoogleSyncPage: React.FC<GoogleSyncPageProps> = ({
  analysis,
  connectorUrl,
  focusedCard,
  actionLog,
  onConfirmedAction,
  onGoToRead,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [editing, setEditing] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [calConfirmed, setCalConfirmed] = useState(false);
  const [docsConfirmed, setDocsConfirmed] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [calFeedback, setCalFeedback] = useState<string | null>(null);
  const [docsFeedback, setDocsFeedback] = useState<string | null>(null);
  const [sendingHook, setSendingHook] = useState<'cal' | 'docs' | null>(null);

  useEffect(() => {
    setSelectedIdx(0);
    setEditing(false);
    setCalConfirmed(false);
    setDocsConfirmed(false);
    setCalFeedback(null);
    setDocsFeedback(null);
  }, [analysis]);

  useEffect(() => {
    if (focusedCard === 'docs') setShowPreview(true);
  }, [focusedCard]);

  if (!analysis) {
    return (
      <section className="page-card" style={{ alignItems: 'center', textAlign: 'center', padding: '48px 24px' }}>
        <CalendarCheck2 size={34} color="#0F766E" aria-hidden="true" />
        <h1 className="page-title">Google Sync</h1>
        <button type="button" className="btn btn-primary" onClick={onGoToRead}>
          Load a Passage First
        </button>
      </section>
    );
  }

  const events: Array<{ label: string; time: string; kind: 'Sprint' | 'Due'; draft: CalendarEventDraft }> = [
    ...analysis.studySprints.map((sp) => ({
      label: sp.title,
      time: sp.suggestedLabel,
      kind: 'Sprint' as const,
      draft: {
        title: `Hey, ABI! — ${sp.title}`,
        startIso: sp.suggestedStartIso,
        endIso: sp.suggestedEndIso,
        description: `Goal: ${sp.focusGoal}\nBreak: ${sp.breakSuggestion}`,
      },
    })),
    ...analysis.deadlines.map((dl) => ({
      label: dl.title,
      time: dl.dueDateLabel,
      kind: 'Due' as const,
      draft: {
        title: `[Due] ${dl.title}`,
        startIso: dl.isoStart,
        endIso: dl.isoEnd,
        description: `Deliverable: ${dl.deliverable}`,
      },
    })),
  ];

  const activeItem = events[Math.min(selectedIdx, Math.max(0, events.length - 1))];
  const effectiveDraft: CalendarEventDraft | null = activeItem
    ? {
        ...activeItem.draft,
        title: editing && customTitle.trim() ? customTitle.trim() : activeItem.draft.title,
        startIso:
          editing && customStart
            ? customStart.length === 16
              ? `${customStart}:00`
              : customStart
            : activeItem.draft.startIso,
        endIso:
          editing && customEnd
            ? customEnd.length === 16
              ? `${customEnd}:00`
              : customEnd
            : activeItem.draft.endIso,
      }
    : null;

  const slug = analysis.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 38);

  const toggleEdit = () => {
    if (!activeItem) return;
    if (!editing) {
      setCustomTitle(activeItem.draft.title);
      setCustomStart(activeItem.draft.startIso.slice(0, 16));
      setCustomEnd(activeItem.draft.endIso.slice(0, 16));
    }
    setEditing((v) => !v);
  };

  const handleOpenGCal = () => {
    if (!effectiveDraft) return;
    window.open(buildGoogleCalendarUrl(effectiveDraft), '_blank', 'noopener,noreferrer');
    onConfirmedAction('calendar', effectiveDraft.title, 'Google Calendar');
    setCalFeedback('Opened pre-filled Google Calendar event.');
  };

  const handleDownloadIcs = (all: boolean) => {
    const list = all ? events.map((e) => e.draft) : effectiveDraft ? [effectiveDraft] : [];
    if (list.length === 0) return;
    downloadFile(
      all ? 'hey-abi-study-plan.ics' : `${slug || 'hey-abi'}-event.ics`,
      generateIcsContent(list),
      'text/calendar;charset=utf-8'
    );
    onConfirmedAction('calendar', all ? `All Plan (${list.length})` : effectiveDraft?.title || 'Event', '.ics File');
    setCalFeedback(all ? 'Downloaded full .ics plan.' : 'Downloaded .ics file.');
  };

  const handleCalWebhook = async () => {
    if (!connectorUrl.trim() || !effectiveDraft) return;
    setSendingHook('cal');
    const res = await triggerConnectorWebhook(connectorUrl, {
      action: 'schedule_google_calendar',
      confirmedByLearner: true,
      event: effectiveDraft,
    });
    setSendingHook(null);
    setCalFeedback(res.message);
    if (res.ok) onConfirmedAction('calendar', effectiveDraft.title, 'Webhook');
  };

  const handleOpenDocs = async () => {
    const copied = await copyStudyGuideForGoogleDocs(analysis);
    window.open('https://docs.google.com/document/create', '_blank', 'noopener,noreferrer');
    onConfirmedAction('docs', analysis.title, 'Google Docs');
    setDocsFeedback(copied ? 'Copied brief & opened Google Docs — press Ctrl+V.' : 'Opened Google Docs.');
  };

  const handleDownloadDoc = (kind: 'doc' | 'md') => {
    if (kind === 'doc') {
      downloadFile(`${slug || 'hey-abi'}-guide.doc`, buildStudyGuideHtml(analysis), 'application/msword;charset=utf-8');
      onConfirmedAction('docs', analysis.title, '.doc File');
      setDocsFeedback('Downloaded .doc study guide.');
    } else {
      downloadFile(`${slug || 'hey-abi'}-guide.md`, analysis.studyGuideMarkdown, 'text/markdown;charset=utf-8');
      onConfirmedAction('docs', analysis.title, '.md File');
      setDocsFeedback('Downloaded .md brief.');
    }
  };

  const handleDocsWebhook = async () => {
    if (!connectorUrl.trim()) return;
    setSendingHook('docs');
    const res = await triggerConnectorWebhook(connectorUrl, {
      action: 'export_google_docs',
      confirmedByLearner: true,
      title: `${analysis.title} — Hey, ABI!`,
      markdown: analysis.studyGuideMarkdown,
      html: buildStudyGuideHtml(analysis),
    });
    setSendingHook(null);
    setDocsFeedback(res.message);
    if (res.ok) onConfirmedAction('docs', analysis.title, 'Webhook');
  };

  return (
    <section className="page-card" aria-label="Learner-Confirmed Google Sync">
      <div className="page-head">
        <h1 className="page-title">
          <CalendarCheck2 size={20} color="#0F766E" aria-hidden="true" />
          <span>Google Sync</span>
        </h1>
        <span className="concept-badge">Learner-Confirmed</span>
      </div>

      <div className="sync-grid">
        {/* Google Calendar Card */}
        <div
          className="sync-card"
          style={focusedCard === 'calendar' ? { borderColor: '#0F766E', background: '#F0FDFA' } : undefined}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15.5 }}>
              <Calendar size={18} color="#0F766E" aria-hidden="true" />
              <span>Google Calendar</span>
            </strong>
            <button type="button" className="btn btn-outline btn-sm" onClick={toggleEdit}>
              <span>{editing ? 'Done' : 'Edit Time'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 205, overflowY: 'auto' }}>
            {events.map((ev, idx) => (
              <button
                key={`${ev.kind}-${idx}`}
                type="button"
                className={`sync-item ${idx === selectedIdx ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedIdx(idx);
                  setEditing(false);
                  setCalConfirmed(false);
                  setCalFeedback(null);
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ev.label}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#0F766E', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={11} aria-hidden="true" />
                    <span>{ev.time}</span>
                  </div>
                </div>
                <span className="term-chip">{ev.kind}</span>
              </button>
            ))}
          </div>

          {editing && activeItem && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <input
                type="text"
                className="form-input"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                aria-label="Event title"
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                <input
                  type="datetime-local"
                  className="form-input"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  aria-label="Start time"
                />
                <input
                  type="datetime-local"
                  className="form-input"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  aria-label="End time"
                />
              </div>
            </div>
          )}

          <div className="confirm-box">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={calConfirmed}
                onChange={(e) => setCalConfirmed(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: '#0F766E' }}
              />
              <span>Confirm selected event</span>
            </label>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!calConfirmed || !effectiveDraft}
              onClick={handleOpenGCal}
              style={{ width: '100%' }}
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>Confirm &amp; Add to Google Calendar</span>
            </button>

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!calConfirmed}
                onClick={() => handleDownloadIcs(false)}
              >
                <Download size={13} aria-hidden="true" />
                <span>.ics</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!calConfirmed}
                onClick={() => handleDownloadIcs(true)}
              >
                <Download size={13} aria-hidden="true" />
                <span>All .ics</span>
              </button>
              {connectorUrl.trim() && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={!calConfirmed || sendingHook === 'cal'}
                  onClick={handleCalWebhook}
                >
                  <Link2 size={13} aria-hidden="true" />
                  <span>Hook</span>
                </button>
              )}
            </div>

            {calFeedback && (
              <div style={{ fontSize: 12, color: '#0F766E', fontWeight: 600 }} role="status">
                {calFeedback}
              </div>
            )}
          </div>
        </div>

        {/* Google Docs Card */}
        <div
          className="sync-card"
          style={focusedCard === 'docs' ? { borderColor: '#0F766E', background: '#F0FDFA' } : undefined}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15.5 }}>
              <FileText size={18} color="#0F766E" aria-hidden="true" />
              <span>Google Docs</span>
            </strong>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowPreview((v) => !v)}
              aria-expanded={showPreview}
            >
              <Eye size={13} aria-hidden="true" />
              <span>{showPreview ? 'Hide' : 'Preview'}</span>
            </button>
          </div>

          <div className="term-row">
            <span className="term-chip">{analysis.chunks.length} Cards</span>
            <span className="term-chip">{analysis.subtextItems.length} Clarity Cues</span>
            <span className="term-chip">{analysis.deadlines.length} Deadlines</span>
            <span className="term-chip">{analysis.studySprints.length} Sprints</span>
          </div>

          {showPreview && (
            <pre
              style={{
                margin: 0,
                maxHeight: 145,
                overflowY: 'auto',
                padding: 10,
                borderRadius: 10,
                background: '#FFFFFF',
                border: '1px solid #CCFBF1',
                fontSize: 11.5,
                lineHeight: 1.5,
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
              }}
            >
              {analysis.studyGuideMarkdown}
            </pre>
          )}

          <div className="confirm-box" style={{ marginTop: 'auto' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={docsConfirmed}
                onChange={(e) => setDocsConfirmed(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: '#0F766E' }}
              />
              <span>Confirm study guide export</span>
            </label>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!docsConfirmed}
              onClick={handleOpenDocs}
              style={{ width: '100%' }}
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>Confirm &amp; Export to Google Docs</span>
            </button>

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!docsConfirmed}
                onClick={() => handleDownloadDoc('doc')}
              >
                <Download size={13} aria-hidden="true" />
                <span>.doc</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!docsConfirmed}
                onClick={() => handleDownloadDoc('md')}
              >
                <Download size={13} aria-hidden="true" />
                <span>.md</span>
              </button>
              {connectorUrl.trim() && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={!docsConfirmed || sendingHook === 'docs'}
                  onClick={handleDocsWebhook}
                >
                  <Link2 size={13} aria-hidden="true" />
                  <span>Hook</span>
                </button>
              )}
            </div>

            {docsFeedback && (
              <div style={{ fontSize: 12, color: '#0F766E', fontWeight: 600 }} role="status">
                {docsFeedback}
              </div>
            )}
          </div>
        </div>
      </div>

      {actionLog.length > 0 && (
        <div className="term-row" aria-label="Confirmed actions">
          {actionLog.slice(0, 5).map((item) => (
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
  );
};
