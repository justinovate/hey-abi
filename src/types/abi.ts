export type OperationalCommandId = 'wake_abi' | 'switch_course' | 'quiet_mode';
export type TaskCommandId = 'make_quiz' | 'set_reminder' | 'read_aloud';
export type CommandId = OperationalCommandId | TaskCommandId;

export interface VoiceCommandConfig {
  id: CommandId;
  stage: 'operational' | 'task';
  label: string;
  enabled: boolean;
  triggers: string[];
}

export type FontPreset = 'sans' | 'wide' | 'mono';
export type FontSizePreset = 'small' | 'medium' | 'large';
export type LineHeightPreset = 'standard' | 'relaxed' | 'airy';
export type LetterSpacingPreset = 'normal' | 'comfortable' | 'wide';

export interface AccessibilitySettings {
  fontPreset: FontPreset;
  fontSize: FontSizePreset;
  lineHeight: LineHeightPreset;
  letterSpacing: LetterSpacingPreset;
  calmReadingMode: boolean;
  quietMode: boolean;
  soundEffects: boolean;
}

export type ConceptVisualKind = 'flow' | 'cycle' | 'balance' | 'layers' | 'anchor';

export interface StudyChunk {
  id: string;
  title: string;
  summary: string;
  keyTerms: string[];
  takeaway: string;
  estimatedMinutes: number;
  visualKind?: ConceptVisualKind;
}

export interface SubtextItem {
  id: string;
  originalPhrase: string;
  category: 'Idiom' | 'Taglish Nuance' | 'Implicit Expectation';
  plainMeaning: string;
  suggestedAction: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  supportiveExplanation: string;
  gentleHint: string;
  visualKind?: ConceptVisualKind;
}

export interface DeadlineItem {
  id: string;
  title: string;
  dueDateLabel: string;
  isoStart: string;
  isoEnd: string;
  priority: 'Gentle' | 'Upcoming' | 'Priority';
  deliverable: string;
}

export interface StudySprint {
  id: string;
  title: string;
  durationMinutes: number;
  suggestedStartIso: string;
  suggestedEndIso: string;
  suggestedLabel: string;
  focusGoal: string;
  breakSuggestion: string;
}

export interface AbiAnalysisResult {
  mode: 'gemini' | 'deterministic';
  model: string;
  generatedAt: string;
  title: string;
  summary: string;
  detectedLanguage: 'English' | 'Taglish (Filipino + English)' | 'Filipino';
  chunks: StudyChunk[];
  subtextItems: SubtextItem[];
  quiz: QuizQuestion[];
  deadlines: DeadlineItem[];
  studySprints: StudySprint[];
  studyGuideMarkdown: string;
  visualNoteInsight?: string;
}

export interface AttachedFile {
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf' | 'docx' | 'pptx' | 'text';
  dataUrl?: string;
  base64?: string;
  extractedText?: string;
  sizeKb: number;
}

export type AttachedImage = AttachedFile;

export interface MicroActionStep {
  id: string;
  stepNumber: 1 | 2 | 3;
  label: string;
  minutes: number;
  done: boolean;
}

export interface SpacedReviewMilestone {
  id: string;
  dayOffset: 1 | 3 | 7 | 14;
  label: string;
  nudge: string;
  startIso: string;
  endIso: string;
  dateLabel: string;
  completed: boolean;
  recallScore?: number;
}

export interface CourseWorkspace {
  id: string;
  name: string;
  code: string;
  inputText: string;
  attachedFile: AttachedFile | null;
  analysis: AbiAnalysisResult | null;
  understoodChunks: Record<string, boolean>;
  quizSelections: Record<string, number>;
  microSteps: MicroActionStep[];
  milestones: SpacedReviewMilestone[];
  syncLog: ConfirmedActionLog[];
}

export type SyncTargetApp = 'google-calendar' | 'canvas-lms' | 'notion' | 'apple-reminders';

export interface DriveConfig {
  folderName: string;
  folderId: string;
  accessToken: string;
  webhookUrl: string;
}

export interface DriveFileEntry {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  webViewLink?: string | null;
  mode: 'google-drive-api' | 'webhook' | 'local-mirror';
}

export type ExportFormat = 'pdf' | 'pptx' | 'docx';

export interface ConfirmedActionLog {
  id: string;
  type: 'calendar' | 'canvas' | 'notion' | 'reminders' | 'drive' | 'export';
  title: string;
  timestamp: string;
  method: string;
}

export type SpacedReviewStage =
  | 'Day 1 · Initial'
  | 'Day 3 · Reinforce'
  | 'Day 7 · Consolidate'
  | 'Day 14 · Mastered';

export interface LearningSessionPoint {
  id: string;
  topic: string;
  dateIso: string;
  dateLabel: string;
  recallScore: number;
  stage: SpacedReviewStage;
  chunksCompleted: number;
}

export interface ScheduledStudyItem {
  id: string;
  title: string;
  startIso: string;
  endIso: string;
  timeLabel: string;
  stage: SpacedReviewStage;
  notes: string;
}
