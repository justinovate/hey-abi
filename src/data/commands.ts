import { VoiceCommandConfig } from '../types/abi';

export const DEFAULT_DRIVE_FOLDER_NAME = 'Hey, ABI! - Demo & Study Resources';

export const DEFAULT_COMMANDS: VoiceCommandConfig[] = [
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
