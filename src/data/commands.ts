import { VoiceCommandConfig } from '../types/abi';

export const DEFAULT_DRIVE_FOLDER_NAME = 'Hey, ABI! - Demo & Study Resources';

export const DEFAULT_COMMANDS: VoiceCommandConfig[] = [
  // Stage 1: Operational Wake & Mode Triggers
  {
    id: 'wake_abi',
    stage: 'operational',
    label: 'Hey, Abi (Wake)',
    enabled: true,
    triggers: ['Hey, Abi', 'Hey, ABI!', 'Hi Abi'],
  },
  {
    id: 'switch_course',
    stage: 'operational',
    label: 'Switch Course',
    enabled: true,
    triggers: ['Switch course', 'Next course', 'Change course'],
  },
  {
    id: 'quiet_mode',
    stage: 'operational',
    label: 'Quiet Mode',
    enabled: true,
    triggers: ['Quiet mode', 'Silent mode', 'Mute voice'],
  },
  // Stage 2: Task Commands
  {
    id: 'make_quiz',
    stage: 'task',
    label: 'Make Quiz',
    enabled: true,
    triggers: ['Make quiz', 'Quiz me', 'Active recall'],
  },
  {
    id: 'set_reminder',
    stage: 'task',
    label: 'Set Reminder',
    enabled: true,
    triggers: ['Set reminder', 'Study plan', 'Learning curve', 'Schedule review'],
  },
  {
    id: 'read_aloud',
    stage: 'task',
    label: 'Read Aloud',
    enabled: true,
    triggers: ['Read aloud', 'Read summary', 'Listen'],
  },
];
