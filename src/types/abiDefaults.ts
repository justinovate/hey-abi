import {
  AbiAnalysisResult,
  AccessibilitySettings,
  AttachedFile,
  CommandId,
  ConfirmedActionLog,
  DeadlineItem,
  DriveConfig,
  DriveFileEntry,
  ExportFormat,
  LearningSessionPoint,
  QuizQuestion,
  ScheduledStudyItem,
  SpacedReviewStage,
  StudyChunk,
  StudySprint,
  SubtextItem,
  VoiceCommandConfig,
} from './abi';

export const ABI_STORAGE_KEYS = {
  accessibility: 'hey_abi_a11y_v5',
  commands: 'hey_abi_commands_v5',
  workspaces: 'hey_abi_workspaces_v2',
} as const;

export const DEFAULT_DRIVE_FOLDER_NAME = 'Hey, ABI! - Demo & Study Resources';
export const DEFAULT_EXPORT_FORMAT: ExportFormat = 'pdf';

/** Calm, low-glare default sensory settings ('sunlit' = #F4F8F8 soft off-white + #0F766E muted teal) */
export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  fontPreset: 'sans',
  fontSize: 'medium',
  lineHeight: 'relaxed',
  letterSpacing: 'normal',
  calmReadingMode: false,
  theme: 'sunlit',
  quietMode: false,
  soundEffects: true,
};

export const DEFAULT_DRIVE_CONFIG: DriveConfig = {
  folderName: DEFAULT_DRIVE_FOLDER_NAME,
  folderId: '',
  accessToken: '',
  webhookUrl: '',
};

/** Canonical toggleable voice commands persisted in localStorage */
export const DEFAULT_VOICE_COMMANDS: VoiceCommandConfig[] = [
  {
    id: 'read_aloud',
    label: 'Read Aloud',
    enabled: true,
    triggers: ['Read aloud', 'Read summary', 'Listen to cards', 'Read my notes'],
  },
  {
    id: 'open_study',
    label: 'Upload & Study',
    enabled: true,
    triggers: ['Open study', 'Upload file', 'Read and chunk', 'Study cards'],
  },
  {
    id: 'open_schedule',
    label: 'Schedule & Curve',
    enabled: true,
    triggers: ['Open schedule', 'Learning curve', 'Set reminder', 'Sync calendar'],
  },
  {
    id: 'export_pdf',
    label: 'Export PDF Pack',
    enabled: true,
    triggers: ['Export PDF', 'Save PDF', 'Make PDF study pack'],
  },
  {
    id: 'export_pptx',
    label: 'Export PPTX Slides',
    enabled: true,
    triggers: ['Export PPTX', 'Export slides', 'Save PowerPoint'],
  },
  {
    id: 'export_docx',
    label: 'Export DOCX Guide',
    enabled: true,
    triggers: ['Export DOCX', 'Save Word doc', 'Export document'],
  },
];

export const SPACED_REVIEW_STAGES: readonly SpacedReviewStage[] = [
  'Day 1 · Initial',
  'Day 3 · Reinforce',
  'Day 7 · Consolidate',
  'Day 14 · Mastered',
] as const;

export const SPACED_STAGE_DAY_OFFSETS: Record<SpacedReviewStage, 1 | 3 | 7 | 14> = {
  'Day 1 · Initial': 1,
  'Day 3 · Reinforce': 3,
  'Day 7 · Consolidate': 7,
  'Day 14 · Mastered': 14,
};

/** Safe localStorage persistence for AccessibilitySettings */
export function loadAccessibilitySettings(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(ABI_STORAGE_KEYS.accessibility);
    if (!raw) return { ...DEFAULT_ACCESSIBILITY_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
      ...parsed,
      fontPreset:
        parsed.fontPreset === 'sans' || parsed.fontPreset === 'wide' || parsed.fontPreset === 'mono'
          ? parsed.fontPreset
          : DEFAULT_ACCESSIBILITY_SETTINGS.fontPreset,
      fontSize:
        parsed.fontSize === 'small' || parsed.fontSize === 'medium' || parsed.fontSize === 'large'
          ? parsed.fontSize
          : DEFAULT_ACCESSIBILITY_SETTINGS.fontSize,
      lineHeight:
        parsed.lineHeight === 'standard' ||
        parsed.lineHeight === 'relaxed' ||
        parsed.lineHeight === 'airy'
          ? parsed.lineHeight
          : DEFAULT_ACCESSIBILITY_SETTINGS.lineHeight,
      letterSpacing:
        parsed.letterSpacing === 'normal' ||
        parsed.letterSpacing === 'comfortable' ||
        parsed.letterSpacing === 'wide'
          ? parsed.letterSpacing
          : DEFAULT_ACCESSIBILITY_SETTINGS.letterSpacing,
      theme: parsed.theme === 'dark' ? 'dark' : 'sunlit',
    };
  } catch {
    return { ...DEFAULT_ACCESSIBILITY_SETTINGS };
  }
}

export function saveAccessibilitySettings(settings: AccessibilitySettings): void {
  try {
    localStorage.setItem(ABI_STORAGE_KEYS.accessibility, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/** Safe localStorage persistence for VoiceCommandConfig[] */
export function loadVoiceCommands(): VoiceCommandConfig[] {
  try {
    const raw = localStorage.getItem(ABI_STORAGE_KEYS.commands);
    if (!raw) return DEFAULT_VOICE_COMMANDS.map((c) => ({ ...c, triggers: [...c.triggers] }));
    const parsed = JSON.parse(raw) as VoiceCommandConfig[];
    if (!Array.isArray(parsed)) {
      return DEFAULT_VOICE_COMMANDS.map((c) => ({ ...c, triggers: [...c.triggers] }));
    }
    return DEFAULT_VOICE_COMMANDS.map((def) => {
      const saved = parsed.find((p) => p.id === (def.id as CommandId));
      if (!saved) return { ...def, triggers: [...def.triggers] };
      return {
        ...def,
        enabled: typeof saved.enabled === 'boolean' ? saved.enabled : def.enabled,
        triggers:
          Array.isArray(saved.triggers) && saved.triggers.length > 0
            ? saved.triggers
            : [...def.triggers],
      };
    });
  } catch {
    return DEFAULT_VOICE_COMMANDS.map((c) => ({ ...c, triggers: [...c.triggers] }));
  }
}

export function saveVoiceCommands(commands: VoiceCommandConfig[]): void {
  try {
    localStorage.setItem(ABI_STORAGE_KEYS.commands, JSON.stringify(commands));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/** Strip binary payloads before saving AttachedFile metadata to localStorage */
export function stripAttachedFileBinary(file: AttachedFile | null): AttachedFile | null {
  if (!file) return null;
  return { ...file, base64: undefined, dataUrl: undefined };
}

/** Ensure every AbiAnalysisResult conforms to positive-only, clean UI contracts */
export function normalizeAnalysisResult(result: AbiAnalysisResult): AbiAnalysisResult {
  const chunks: StudyChunk[] = Array.isArray(result.chunks)
    ? result.chunks.map((c, idx) => ({
        id: c.id || `chunk-${idx + 1}`,
        title: c.title?.trim() || `Section ${idx + 1}`,
        summary: c.summary?.trim() || '',
        keyTerms: Array.isArray(c.keyTerms) ? c.keyTerms : [],
        takeaway: c.takeaway?.trim() || c.summary?.trim() || '',
        estimatedMinutes: typeof c.estimatedMinutes === 'number' ? c.estimatedMinutes : 2,
        visualKind: c.visualKind,
      }))
    : [];

  const subtextItems: SubtextItem[] = Array.isArray(result.subtextItems) ? result.subtextItems : [];

  const quiz: QuizQuestion[] = Array.isArray(result.quiz)
    ? result.quiz.map((q, idx) => ({
        id: q.id || `q-${idx + 1}`,
        question: q.question?.trim() || '',
        options: Array.isArray(q.options) ? q.options : [],
        correctIndex:
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 ? q.correctIndex : 0,
        supportiveExplanation:
          q.supportiveExplanation?.trim() ||
          'Awesome work! You connected that concept cleanly.',
        gentleHint:
          q.gentleHint?.trim() ||
          'Take a quick look back at the matching study card and give it another try whenever you are ready.',
        visualKind: q.visualKind,
      }))
    : [];

  const deadlines: DeadlineItem[] = Array.isArray(result.deadlines) ? result.deadlines : [];
  const studySprints: StudySprint[] = Array.isArray(result.studySprints) ? result.studySprints : [];

  return {
    ...result,
    chunks,
    subtextItems,
    quiz,
    deadlines,
    studySprints,
    studyGuideMarkdown: result.studyGuideMarkdown || '',
  };
}

export function createScheduledStudyItem(params: {
  id: string;
  title: string;
  startIso: string;
  endIso: string;
  timeLabel: string;
  stage: SpacedReviewStage;
  notes: string;
  completed?: boolean;
}): ScheduledStudyItem {
  return {
    id: params.id,
    title: params.title,
    startIso: params.startIso,
    endIso: params.endIso,
    timeLabel: params.timeLabel,
    stage: params.stage,
    notes: params.notes,
    completed: Boolean(params.completed),
  };
}

export function createLearningSessionPoint(params: {
  id: string;
  topic: string;
  dateIso: string;
  dateLabel: string;
  recallScore: number;
  stage: SpacedReviewStage;
  chunksCompleted: number;
}): LearningSessionPoint {
  return {
    id: params.id,
    topic: params.topic,
    dateIso: params.dateIso,
    dateLabel: params.dateLabel,
    recallScore: Math.max(0, Math.min(100, Math.round(params.recallScore))),
    stage: params.stage,
    chunksCompleted: Math.max(0, params.chunksCompleted),
  };
}

export function createDriveFileEntry(params: {
  id?: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string | null;
  mode?: DriveFileEntry['mode'];
}): DriveFileEntry {
  return {
    id: params.id || `drive-${Date.now()}`,
    name: params.name || 'Untitled',
    mimeType: params.mimeType || 'application/octet-stream',
    modifiedTime: params.modifiedTime || new Date().toISOString(),
    webViewLink: params.webViewLink ?? null,
    mode: params.mode || 'local-mirror',
  };
}

export function createConfirmedActionLog(
  type: ConfirmedActionLog['type'],
  title: string,
  method: string
): ConfirmedActionLog {
  const timestamp = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    title,
    timestamp,
    method,
  };
}
