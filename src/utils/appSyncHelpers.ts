import {
  AbiAnalysisResult,
  CourseWorkspace,
  LearningSessionPoint,
  MicroActionStep,
  ScheduledStudyItem,
  SpacedReviewStage,
} from '../types/abi';
import {
  createLearningSessionPoint,
  createScheduledStudyItem,
  SPACED_STAGE_DAY_OFFSETS,
} from '../types/abiDefaults';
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

export const STAGE_DAY_OFFSETS: Record<SpacedReviewStage, 1 | 3 | 7 | 14> =
  SPACED_STAGE_DAY_OFFSETS;

/** Generate Ebbinghaus Forgetting Curve ScheduledStudyItem[] (Day 1, 3, 7, 14) */
export function buildScheduledStudyItems(
  topicLabel: string,
  baseDate = new Date()
): ScheduledStudyItem[] {
  const plan: Array<{
    stage: SpacedReviewStage;
    dayOffset: 1 | 3 | 7 | 14;
    notes: string;
  }> = [
    {
      stage: 'Day 1 · Initial',
      dayOffset: 1,
      notes: `Quick 10-min initial recall of "${topicLabel}" while fresh.`,
    },
    {
      stage: 'Day 3 · Reinforce',
      dayOffset: 3,
      notes: `Revisit study cards & 3-question check for "${topicLabel}".`,
    },
    {
      stage: 'Day 7 · Consolidate',
      dayOffset: 7,
      notes: `Connect "${topicLabel}" concepts from memory without peeking.`,
    },
    {
      stage: 'Day 14 · Mastered',
      dayOffset: 14,
      notes: `Final spaced recall to lock "${topicLabel}" into long-term memory.`,
    },
  ];

  return plan.map((item) => {
    const start = new Date(baseDate);
    start.setDate(start.getDate() + (item.dayOffset === 1 ? 0 : item.dayOffset - 1));
    start.setHours(17, 0, 0, 0);
    const end = new Date(start.getTime() + 20 * 60 * 1000);

    return createScheduledStudyItem({
      id: `sched-d${item.dayOffset}-${Date.now()}`,
      title: `${item.stage} — ${topicLabel}`,
      startIso: toLocalIso(start),
      endIso: toLocalIso(end),
      timeLabel:
        item.dayOffset === 1 ? `Today · ${formatShortDate(start)}` : formatShortDate(start),
      stage: item.stage,
      notes: item.notes,
      completed: false,
    });
  });
}

/** Build baseline LearningSessionPoint[] aligned with scheduled spaced-review stages */
export function buildLearningCurvePoints(
  topicLabel: string,
  scheduledItems: ScheduledStudyItem[],
  recallBoost = 0,
  chunksCompleted = 0
): LearningSessionPoint[] {
  const baseCompletedScores = [90, 88, 91, 95];
  const basePlannedScores = [84, 68, 60, 56];

  return scheduledItems.map((item, idx) => {
    const base = item.completed
      ? baseCompletedScores[idx] ?? 90
      : basePlannedScores[idx] ?? 65;
    const recallScore = Math.max(
      40,
      Math.min(100, item.completed ? Math.max(base, recallBoost || base) : base)
    );
    return createLearningSessionPoint({
      id: `curve-${item.id}`,
      topic: topicLabel,
      dateIso: item.startIso,
      dateLabel: `Day ${STAGE_DAY_OFFSETS[item.stage]}`,
      recallScore,
      stage: item.stage,
      chunksCompleted,
    });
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
      label: `Scan or listen to the study cards for "${focusTitle}"`,
      minutes: 5,
      done: false,
    },
    {
      id: `step-2-${Date.now()}`,
      stepNumber: 2,
      label: firstDeadline
        ? `Draft 3 rough bullet points for "${firstDeadline}"`
        : `Review study cards & complete the active-recall quiz`,
      minutes: 15,
      done: false,
    },
    {
      id: `step-3-${Date.now()}`,
      stepNumber: 3,
      label: `Check off Day 1 · Initial & confirm your Day 3 · Reinforce reminder`,
      minutes: 5,
      done: false,
    },
  ];
}

export function createEmptyCourseWorkspace(id: string, name: string, code: string): CourseWorkspace {
  const scheduledItems = buildScheduledStudyItems(name);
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
    scheduledItems,
    learningCurve: buildLearningCurvePoints(name, scheduledItems),
    driveFiles: [],
    syncLog: [],
  };
}

export function scheduledItemsToCalendarDrafts(
  course: CourseWorkspace
): CalendarEventDraft[] {
  return course.scheduledItems.map((item) => ({
    title: `[${course.code}] ${item.title}`,
    startIso: item.startIso,
    endIso: item.endIso,
    description: `${item.notes}\n\n3-Step Micro-Actions:\n${course.microSteps
      .map((s) => `${s.stepNumber}. ${s.label} (${s.minutes} min)`)
      .join('\n')}`,
  }));
}

/** 1. Google Calendar Sync */
export function syncToGoogleCalendar(course: CourseWorkspace, itemIdx: number): string {
  const drafts = scheduledItemsToCalendarDrafts(course);
  const chosen = drafts[Math.min(itemIdx, drafts.length - 1)];
  if (!chosen) return '';
  const url = buildGoogleCalendarUrl(chosen);
  window.open(url, '_blank', 'noopener,noreferrer');
  return chosen.title;
}

/** 2. Canvas LMS Sync (.ics Canvas Calendar import) */
export function exportForCanvasLms(course: CourseWorkspace): string {
  const drafts = scheduledItemsToCalendarDrafts(course);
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
    '| Stage | Target Date | Focus Notes | Done |',
    '|---|---|---|---|',
    ...course.scheduledItems.map(
      (item) => `| ${item.stage} | ${item.timeLabel} | ${item.notes} | ${item.completed ? 'Yes' : 'No'} |`
    ),
  ];

  if (course.analysis) {
    lines.push('', '## Study Cards');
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
  const nowStamp = toLocalIso(new Date()).replace(/[-:]/g, '') + 'Z';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hey ABI//Apple Reminders Spaced Plan//EN',
  ];

  course.scheduledItems.forEach((item, idx) => {
    const dueStamp = item.startIso.replace(/[-:]/g, '');
    lines.push(
      'BEGIN:VTODO',
      `UID:hey-abi-rem-${Date.now()}-${idx}@heyabi.local`,
      `DTSTAMP:${nowStamp}`,
      `DUE:${dueStamp}`,
      `SUMMARY:[${course.code}] ${item.title}`,
      `DESCRIPTION:${item.notes}`,
      'STATUS:NEEDS-ACTION',
      'END:VTODO'
    );
  });

  lines.push('END:VCALENDAR');
  const ics = lines.join('\r\n');
  const slug = course.code.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'course';
  downloadFile(`${slug}-apple-reminders.ics`, ics, 'text/calendar;charset=utf-8');

  const checklist = course.scheduledItems
    .map((item) => `• [${course.code}] ${item.stage} (${item.timeLabel}): ${item.notes}`)
    .join('\n');
  try {
    await navigator.clipboard.writeText(checklist);
  } catch {
    // ignore
  }
  return `${slug}-apple-reminders.ics`;
}
