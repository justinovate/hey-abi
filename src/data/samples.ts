import { SamplePreset, VoiceCommandConfig } from '../types/abi';

export const DEFAULT_COMMANDS: VoiceCommandConfig[] = [
  {
    id: 'read_aloud',
    label: 'Read Aloud',
    shortLabel: 'Read Aloud',
    description: 'Speaks simplified cards or questions aloud at a calm pace.',
    enabled: true,
    triggers: ['Hey, ABI! read aloud', 'read this to me', 'basahin mo'],
  },
  {
    id: 'simplify_chunk',
    label: 'Simplify & Chunk',
    shortLabel: 'Simplify',
    description: 'Opens Read & Chunk with bite-sized cards and Taglish/idiom clarity.',
    enabled: true,
    triggers: ['Hey, ABI! simplify', 'Hey, ABI! simplify and chunk', 'paki explain'],
  },
  {
    id: 'generate_quiz',
    label: 'Quiz Me',
    shortLabel: 'Quiz Me',
    description: 'Opens a low-anxiety 1-question-at-a-time active-recall check.',
    enabled: true,
    triggers: ['Hey, ABI! quiz me', 'practice quiz', 'mag-quiz tayo'],
  },
  {
    id: 'extract_plan',
    label: 'Extract Deadlines',
    shortLabel: 'Deadlines',
    description: 'Pulls due dates and 15–25 min study blocks into Google Sync.',
    enabled: true,
    triggers: ['Hey, ABI! extract deadlines', 'make a study plan', 'ano mga deadline'],
  },
  {
    id: 'schedule_calendar',
    label: 'Schedule Study',
    shortLabel: 'Schedule Study',
    description: 'Opens Google Sync Calendar card for learner-confirmed scheduling.',
    enabled: true,
    triggers: ['Hey, ABI! schedule study', 'Hey, ABI! schedule study block', 'add to calendar'],
  },
  {
    id: 'export_docs',
    label: 'Export Doc',
    shortLabel: 'Export Doc',
    description: 'Opens Google Sync Docs card for learner-confirmed export.',
    enabled: true,
    triggers: ['Hey, ABI! export doc', 'Hey, ABI! export to Google Docs', 'save to google docs'],
  },
];

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'taglish-cogpsych',
    badge: 'Taglish + Lecture & Announcement',
    title: 'Cognitive Load & Working Memory (Taglish)',
    subtitle: 'Bilingual class chat + dense theory + idioms + Friday/Monday deadlines',
    content: `Guys, quick reminder lang before our midterm week starts — huwag niyo na i-cram 'to, let's hit the ground running!

Working memory is the brain's temporary workspace that holds and manipulates a limited amount of information at once, typically around 4 chunks for complex tasks. According to Cognitive Load Theory (Sweller), learning breaks down when extraneous cognitive load — like cluttered slides, walls of unformatted text, or multi-step verbal instructions delivered too fast — crowds out germane cognitive load, which is the mental effort used to build lasting schemas in long-term memory. Chunking, dual coding (pairing simple visuals with short text), and spaced retrieval practice reduce overload and significantly improve retention for all learners.

Please bite the bullet and finish the 1-page Reflection Paper by Friday, Dec 5 at 11:59 PM on Blackboard (PDF format, minimum 300 words, include 2 real-life study examples). Also, give me a ballpark figure of your group topic via Messenger by tomorrow at 6:00 PM so we can touch base before the Mini-Quiz on Monday, Dec 8 at 10:00 AM. It would be wise to review the 3 types of cognitive load (intrinsic, extraneous, germane) ahead of time — don't leave any stone unturned!`,
  },
  {
    id: 'english-bio-lab',
    badge: 'Dense English Syllabus & Lab',
    title: 'Neuroplasticity & Synaptic Pruning Lab Brief',
    subtitle: 'Dense academic paragraph + implicit professor subtext + multi-step lab deliverables',
    content: `MODULE 4 BRIEFING — NEUROPLASTICITY & HABIT FORMATION

Neuroplasticity refers to the nervous system's lifelong capacity to reorganize its synaptic connections in response to repeated experience, learning, or environmental shifts. Long-Term Potentiation (LTP) strengthens frequently co-activated neural pathways ("neurons that fire together wire together"), lowering the activation threshold for future recall. Conversely, synaptic pruning selectively eliminates weak or rarely used synapses to optimize metabolic efficiency across cortical networks. Sleep consolidation, particularly slow-wave sleep, plays a critical gatekeeping role by replaying hippocampal memory traces and stabilizing them within the neocortex.

LAB & ASSESSMENT INSTRUCTIONS:
Students are expected to come prepared to Wednesday's lab session (Dec 9 at 2:00 PM) having annotated the two peer-reviewed abstracts in Folder B. Please note that late submissions will generally not be looked upon favorably unless cleared in advance. Your Pre-Lab Concept Map is due Tuesday, Dec 8 at 8:00 PM, and the final 5-minute peer walkthrough slides must be uploaded by Thursday, Dec 10 at 5:00 PM. In a nutshell, focus on contrasting LTP with synaptic pruning rather than memorizing every neurotransmitter name. Keep in mind that active recall beats passive rereading every single time.`,
  },
];
