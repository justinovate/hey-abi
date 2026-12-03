import {
  AbiAnalysisResult,
  CourseWorkspace,
  MicroActionStep,
  SpacedReviewMilestone,
} from '../types/abi';
import {
  buildGoogleCalendarUrl,
  CalendarEventDraft,
  downloadFile,
  generateIcsContent,
} from './exportHelpers';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalIso(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

/** Generate Ebbinghaus Forgetting Curve Spaced-Review Milestones (Day 1, 3, 7, 14) */
export function buildEbbinghausMilestones(topicLabel: string, baseDate = new Date()): SpacedReviewMilestone[] {
  const plan: Array<{ dayOffset: 1 | 3 | 7 | 14; label: string; nudge: string }> = [
    {
      dayOffset: 1,
      label: 'Day 1 · First Recall',
      nudge: `Quick 10-min recall of "${topicLabel}" while fresh.`,
    },
    {
      dayOffset: 3,
      label: 'Day 3 · Reinforce',
      nudge: `Revisit visual cards & 3-question check for "${topicLabel}".`,
    },
    {
      dayOffset: 7,
      label: 'Day 7 · Consolidate',
      nudge: `Connect "${topicLabel}" concepts from memory without peeking.`,
    },
    {
      dayOffset: 14,
      label: 'Day 14 · Long-Term Lock',
      nudge: `Final spaced recall to anchor "${topicLabel}" in long-term memory.`,
    },
  ];

  return plan.map((item) => {
    const start = new Date(baseDate);
    start.setDate(start.getDate() + (item.dayOffset === 1 ? 0 : item.dayOffset - 1));
    start.setHours(17, 0, 0, 0);
    const end = new Date(start.getTime() + 20 * 60 * 1000);

    return {
      id: `ebb-d${item.dayOffset}-${Date.now()}`,
      dayOffset: item.dayOffset,
      label: item.label,
      nudge: item.nudge,
      startIso: toLocalIso(start),
      endIso: toLocalIso(end),
      dateLabel: item.dayOffset === 1 ? `Today · ${formatShortDate(start)}` : formatShortDate(start),
      completed: false,
    };
  });
}

/** Automatically break a study file/deadline into 3 low-friction micro-actions */
export function buildThreeStepMicroActions(
  courseName: string,
  analysis: AbiAnalysisResult | null
): MicroActionStep[] {
  const focusTitle = analysis?.title || courseName;
  const firstDeadline = analysis?.deadlines[0]?.title;
  return [
    {
      id: `step-1-${Date.now()}`,
      stepNumber: 1,
      label: `Scan or listen to the bimodal summary for "${focusTitle}"`,
      minutes: 5,
      done: false,
    },
    {
      id: `step-2-${Date.now()}`,
      stepNumber: 2,
      label: firstDeadline
        ? `Draft 3 rough bullet points for "${firstDeadline}"`
        : `Review visual concept cards & complete the active-recall check`,
      minutes: 15,
      done: false,
    },
    {
      id: `step-3-${Date.now()}`,
      stepNumber: 3,
      label: `Check off Day 1 recall & confirm your Day 3 reminder`,
      minutes: 5,
      done: false,
    },
  ];
}

export function createEmptyCourseWorkspace(id: string, name: string, code: string): CourseWorkspace {
  return {
    id,
    name,
    code,
    inputText: '',
    attachedFile: null,
    analysis: null,
    understoodChunks: {},
    quizSelections: {},
    microSteps: buildThreeStepMicroActions(name, null),
    milestones: buildEbbinghausMilestones(name),
    syncLog: [],
  };
}

export function milestonesToCalendarDrafts(
  course: CourseWorkspace
): CalendarEventDraft[] {
  const topic = course.analysis?.title || course.name;
  return course.milestones.map((m) => ({
    title: `[${course.code}] ${m.label} — ${topic}`,
    startIso: m.startIso,
    endIso: m.endIso,
    description: `${m.nudge}\n\n3-Step Micro-Actions:\n${course.microSteps
      .map((s) => `${s.stepNumber}. ${s.label} (${s.minutes} min)`)
      .join('\n')}`,
  }));
}

/** 1. Google Calendar Sync */
export function syncToGoogleCalendar(course: CourseWorkspace, milestoneIdx: number): string {
  const drafts = milestonesToCalendarDrafts(course);
  const chosen = drafts[Math.min(milestoneIdx, drafts.length - 1)];
  if (!chosen) return '';
  const url = buildGoogleCalendarUrl(chosen);
  window.open(url, '_blank', 'noopener,noreferrer');
  return chosen.title;
}

/** 2. Canvas LMS Sync (.ics Canvas Calendar import + structured planner JSON) */
export function exportForCanvasLms(course: CourseWorkspace): string {
  const drafts = milestonesToCalendarDrafts(course);
  const ics = generateIcsContent(drafts);
  const slug = course.code.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'course';
  downloadFile(`${slug}-canvas-lms-schedule.ics`, ics, 'text/calendar;charset=utf-8');
  return `${slug}-canvas-lms-schedule.ics`;
}

/** 3. Notion Sync (Notion-formatted Markdown + clipboard copy + .md import file) */
export async function exportForNotion(course: CourseWorkspace): Promise<string> {
  const topic = course.analysis?.title || course.name;
  const lines = [
    `# ${course.code} — ${topic}`,
    '',
    `> Generated with Hey, ABI! · Ebbinghaus Spaced Review Plan (Day 1, 3, 7, 14)`,
    '',
    '## 3-Step Micro-Actions',
    ...course.microSteps.map(
      (s) => `- [${s.done ? 'x' : ' '}] **Step ${s.stepNumber} (${s.minutes} min):** ${s.label}`
    ),
    '',
    '## Spaced Review Schedule (Day 1 / 3 / 7 / 14)',
    '| Stage | Target Date | Nudge | Done |',
    '|---|---|---|---|',
    ...course.milestones.map(
      (m) => `| ${m.label} | ${m.dateLabel} | ${m.nudge} | ${m.completed ? 'Yes' : 'No'} |`
    ),
  ];

  if (course.analysis) {
    lines.push('', '## Visual Concept Cards');
    course.analysis.chunks.forEach((c, idx) => {
      lines.push(`### ${idx + 1}. ${c.title}`, c.summary, '');
    });
  }

  const md = lines.join('\n');
  try {
    await navigator.clipboard.writeText(md);
  } catch {
    // ignore clipboard block
  }
  const slug = course.code.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'course';
  downloadFile(`${slug}-notion-study-plan.md`, md, 'text/markdown;charset=utf-8');
  return `${slug}-notion-study-plan.md`;
}

/** 4. Apple Reminders Sync (VTODO .ics for macOS/iOS Reminders + checklist copy) */
export async function exportForAppleReminders(course: CourseWorkspace): Promise<string> {
  const topic = course.analysis?.title || course.name;
  const nowStamp = toLocalIso(new Date()).replace(/[-:]/g, '') + 'Z';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hey ABI//Apple Reminders Spaced Plan//EN',
  ];

  course.milestones.forEach((m, idx) => {
    const dueStamp = m.startIso.replace(/[-:]/g, '');
    lines.push(
      'BEGIN:VTODO',
      `UID:hey-abi-rem-${Date.now()}-${idx}@heyabi.local`,
      `DTSTAMP:${nowStamp}`,
      `DUE:${dueStamp}`,
      `SUMMARY:[${course.code}] ${m.label} — ${topic}`,
      `DESCRIPTION:${m.nudge}`,
      'STATUS:NEEDS-ACTION',
      'END:VTODO'
    );
  });

  lines.push('END:VCALENDAR');
  const ics = lines.join('\r\n');
  const slug = course.code.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'course';
  downloadFile(`${slug}-apple-reminders.ics`, ics, 'text/calendar;charset=utf-8');

  const checklist = course.milestones
    .map((m) => `• [${course.code}] ${m.label} (${m.dateLabel}): ${m.nudge}`)
    .join('\n');
  try {
    await navigator.clipboard.writeText(checklist);
  } catch {
    // ignore
  }
  return `${slug}-apple-reminders.ics`;
}
