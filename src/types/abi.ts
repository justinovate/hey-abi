export type CommandId =
  | 'read_aloud'
  | 'open_study'
  | 'open_schedule'
  | 'export_pdf'
  | 'export_pptx'
  | 'export_docx';

export interface VoiceCommandConfig {
  id: CommandId;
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
}

export interface StudyChunk {
  id: string;
  title: string;
  summary: string;
  keyTerms: string[];
  takeaway: string;
  estimatedMinutes: number;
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
  recallScore: number; // 0-100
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

export interface DriveFileEntry {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  webViewLink?: string | null;
  mode: 'google-drive-api' | 'webhook' | 'local-mirror';
}

export interface DriveConfig {
  folderName: string;
  folderId: string;
  accessToken: string;
  webhookUrl: string;
}

export type ExportFormat = 'pdf' | 'pptx' | 'docx';

export interface ConfirmedActionLog {
  id: string;
  type: 'calendar' | 'drive' | 'export';
  title: string;
  timestamp: string;
  method: string;
}
