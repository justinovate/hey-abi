import { AbiAnalysisResult } from '../types/abi';

export interface CalendarEventDraft {
  title: string;
  startIso: string;
  endIso: string;
  description: string;
  location?: string;
}

function toGCalDateStamp(iso: string): string {
  // Format as YYYYMMDDTHHMMSS (local time floating so Google Calendar uses the learner's own timezone)
  const clean = iso.replace(/[-:]/g, '').replace(/\.\d+Z?$/, '').replace(/Z$/, '');
  return clean.length >= 15 ? clean.slice(0, 15) : `${clean}00`;
}

export function buildGoogleCalendarUrl(event: CalendarEventDraft): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toGCalDateStamp(event.startIso)}/${toGCalDateStamp(event.endIso)}`,
    details: `${event.description}\n\nCreated with Hey, Abi (Learner-Confirmed • Non-Diagnostic Study Assistant)`,
  });
  if (event.location) {
    params.set('location', event.location);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function generateIcsContent(events: CalendarEventDraft[]): string {
  const nowStamp = toGCalDateStamp(new Date().toISOString()) + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hey Abi//Neurodivergent Learning Support//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  events.forEach((ev, idx) => {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:hey-abi-${Date.now()}-${idx}@heyabi.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${toGCalDateStamp(ev.startIso)}`);
    lines.push(`DTEND:${toGCalDateStamp(ev.endIso)}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    lines.push(
      `DESCRIPTION:${escapeIcsText(
        `${ev.description}\n\nLearner-confirmed via Hey, Abi (Support Tool Only • Non-Diagnostic)`
      )}`
    );
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildStudyGuideHtml(analysis: AbiAnalysisResult): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const chunksHtml = analysis.chunks
    .map(
      (c, i) => `
      <div style="margin-bottom:16px;padding:12px 16px;border-left:4px solid #0D9488;background:#F8FAFC;">
        <h3 style="margin:0 0 6px;color:#0F172A;">${i + 1}. ${esc(c.title)} (~${c.estimatedMinutes} min)</h3>
        <p style="margin:0 0 8px;line-height:1.7;color:#0F172A;">${esc(c.summary)}</p>
        <p style="margin:0 0 4px;font-size:13px;color:#0D9488;"><strong>Key Terms:</strong> ${esc(c.keyTerms.join(', '))}</p>
        <p style="margin:0;font-size:13px;color:#334155;"><strong>Remember:</strong> ${esc(c.takeaway)}</p>
      </div>`
    )
    .join('');

  const subtextHtml = analysis.subtextItems
    .map(
      (s) => `
      <li style="margin-bottom:8px;">
        <strong>"${esc(s.originalPhrase)}"</strong> (${esc(s.category)}): ${esc(s.plainMeaning)}
        <br/><span style="color:#0D9488;">Next step: ${esc(s.suggestedAction)}</span>
      </li>`
    )
    .join('');

  const deadlinesHtml = analysis.deadlines
    .map(
      (d) => `
      <li style="margin-bottom:8px;">
        &#9744; <strong>${esc(d.title)}</strong> — ${esc(d.dueDateLabel)} (${esc(d.priority)})<br/>
        <span style="color:#475569;">${esc(d.deliverable)}</span>
      </li>`
    )
    .join('');

  const sprintsHtml = analysis.studySprints
    .map(
      (sp) => `
      <li style="margin-bottom:8px;">
        &#9744; <strong>${esc(sp.title)}</strong> — ${esc(sp.suggestedLabel)}<br/>
        <span style="color:#475569;">Goal: ${esc(sp.focusGoal)} | Break: ${esc(sp.breakSuggestion)}</span>
      </li>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${esc(analysis.title)} — Hey, Abi Study Guide</title>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;max-width:740px;margin:32px auto;color:#0F172A;line-height:1.7;">
  <p style="font-size:12px;color:#0D9488;text-transform:uppercase;letter-spacing:0.06em;">Hey, Abi (Assistive-Based Intelligence) • Support Tool Only • Non-Diagnostic • Learner-Confirmed Export</p>
  <h1 style="color:#0F172A;border-bottom:2px solid #CCFBF1;padding-bottom:8px;">${esc(analysis.title)}</h1>
  <p style="font-size:15px;color:#334155;">${esc(analysis.summary)}</p>
  <h2 style="color:#0D9488;margin-top:24px;">Simplified Study Chunks</h2>
  ${chunksHtml}
  <h2 style="color:#0D9488;margin-top:24px;">Decoded Idioms &amp; Subtext</h2>
  <ul>${subtextHtml}</ul>
  <h2 style="color:#0D9488;margin-top:24px;">Deadlines &amp; Deliverables Checklist</h2>
  <ul style="list-style:none;padding-left:0;">${deadlinesHtml}</ul>
  <h2 style="color:#0D9488;margin-top:24px;">Calm Study Sprints</h2>
  <ul style="list-style:none;padding-left:0;">${sprintsHtml}</ul>
</body>
</html>`;
}

export async function copyStudyGuideForGoogleDocs(analysis: AbiAnalysisResult): Promise<boolean> {
  const html = buildStudyGuideHtml(analysis);
  const plain = analysis.studyGuideMarkdown;
  try {
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(plain);
      return true;
    }
    return false;
  } catch {
    try {
      await navigator.clipboard.writeText(plain);
      return true;
    } catch {
      return false;
    }
  }
}
