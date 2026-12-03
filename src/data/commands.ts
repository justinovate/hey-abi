import { VoiceCommandConfig } from '../types/abi';

export const DEFAULT_DRIVE_FOLDER_NAME = 'Hey, ABI! - Demo & Study Resources';

export const DEFAULT_COMMANDS: VoiceCommandConfig[] = [
  {
    id: 'read_aloud',
    label: 'Read Aloud',
    enabled: true,
    triggers: ['Hey, ABI! read aloud', 'read this', 'basahin mo'],
  },
  {
    id: 'open_study',
    label: 'Upload & Study',
    enabled: true,
    triggers: ['Hey, ABI! upload', 'Hey, ABI! study', 'Hey, ABI! simplify', 'chunk this'],
  },
  {
    id: 'open_schedule',
    label: 'Schedule & Learning Curve',
    enabled: true,
    triggers: ['Hey, ABI! schedule', 'Hey, ABI! learning curve', 'check schedule', 'my progress'],
  },
  {
    id: 'export_pdf',
    label: 'Export PDF to Drive',
    enabled: true,
    triggers: ['Hey, ABI! export pdf', 'create pdf', 'save pdf'],
  },
  {
    id: 'export_pptx',
    label: 'Export PowerPoint to Drive',
    enabled: true,
    triggers: ['Hey, ABI! export ppt', 'Hey, ABI! export powerpoint', 'create slides'],
  },
  {
    id: 'export_docx',
    label: 'Export Word Doc to Drive',
    enabled: true,
    triggers: ['Hey, ABI! export doc', 'Hey, ABI! export docx', 'Hey, ABI! export word', 'export to drive'],
  },
];
