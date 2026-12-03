import {
  AbiAnalysisResult,
  AttachedImage,
  DeadlineItem,
  QuizQuestion,
  StudyChunk,
  StudySprint,
  SubtextItem,
} from '../types/abi';

interface SubtextRule {
  pattern: RegExp;
  displayPhrase: string;
  category: SubtextItem['category'];
  plainMeaning: string;
  suggestedAction: string;
}

const SUBTEXT_RULES: SubtextRule[] = [
  {
    pattern: /huwag\s+niyo\s+na\s+i-?cram/i,
    displayPhrase: "Huwag niyo na i-cram 'to",
    category: 'Taglish Nuance',
    plainMeaning: 'Please do not wait until the last night to start this task.',
    suggestedAction: 'Start with just one 15-minute sprint today so the workload stays small.',
  },
  {
    pattern: /hit\s+the\s+ground\s+running/i,
    displayPhrase: 'Hit the ground running',
    category: 'Idiom',
    plainMeaning: 'Start working right away with steady energy, instead of delaying.',
    suggestedAction: 'Pick the first small checklist item and finish it in your first sprint.',
  },
  {
    pattern: /bite\s+the\s+bullet/i,
    displayPhrase: 'Bite the bullet',
    category: 'Idiom',
    plainMeaning: 'Go ahead and get a tough or boring task done even if it feels uncomfortable.',
    suggestedAction: 'Break the task into a tiny 10-minute starter step (like writing the title and 3 bullets).',
  },
  {
    pattern: /ballpark\s+figure/i,
    displayPhrase: 'Ballpark figure',
    category: 'Idiom',
    plainMeaning: 'A rough idea or approximate estimate — it does not need to be final or perfect.',
    suggestedAction: 'Send a 1–2 sentence draft topic idea before the check-in deadline.',
  },
  {
    pattern: /touch\s+base/i,
    displayPhrase: 'Touch base',
    category: 'Idiom',
    plainMeaning: 'Have a quick, brief check-in message or short chat to confirm progress.',
    suggestedAction: 'Send a short status update with one question if you feel stuck.',
  },
  {
    pattern: /don'?t\s+leave\s+any\s+stone\s+unturned/i,
    displayPhrase: "Don't leave any stone unturned",
    category: 'Idiom',
    plainMeaning: 'Review every part of the listed topics thoroughly, including details.',
    suggestedAction: 'Check off each key concept in the study chunks before the quiz.',
  },
  {
    pattern: /it\s+would\s+be\s+wise\s+to\s+([^.!?\n]+)/i,
    displayPhrase: 'It would be wise to...',
    category: 'Implicit Expectation',
    plainMeaning: 'This polite phrasing is a strong hint: the instructor expects you to do this and it will likely appear on the assessment.',
    suggestedAction: 'Treat this item as a required study priority, not just an optional tip.',
  },
  {
    pattern: /not\s+be\s+looked\s+upon\s+favorably/i,
    displayPhrase: 'Will generally not be looked upon favorably',
    category: 'Implicit Expectation',
    plainMeaning: 'Late work will likely lose points or not be accepted unless you ask permission early.',
    suggestedAction: 'Aim to submit 2–3 hours early, or message the instructor beforehand if you need an extension.',
  },
  {
    pattern: /come\s+prepared\s+to\s+([^.!?\n]+)/i,
    displayPhrase: 'Expected to come prepared',
    category: 'Implicit Expectation',
    plainMeaning: 'There is pre-work you must finish BEFORE class starts — not during class.',
    suggestedAction: 'Schedule a 20-minute pre-class sprint the evening before.',
  },
  {
    pattern: /in\s+a\s+nutshell/i,
    displayPhrase: 'In a nutshell',
    category: 'Idiom',
    plainMeaning: 'Here is the short, main takeaway that matters most.',
    suggestedAction: 'Highlight the sentence right after this phrase as your core exam focus.',
  },
  {
    pattern: /keep\s+in\s+mind/i,
    displayPhrase: 'Keep in mind',
    category: 'Implicit Expectation',
    plainMeaning: 'Remember this key rule because it directly affects how you should study or answer.',
    suggestedAction: 'Pin this point to the top of your study guide.',
  },
  {
    pattern: /quick\s+reminder\s+lang/i,
    displayPhrase: 'Quick reminder lang',
    category: 'Taglish Nuance',
    plainMeaning: 'A friendly heads-up — though casual in tone, the tasks mentioned still carry firm deadlines.',
    suggestedAction: 'Extract every date mentioned after this greeting into your calendar.',
  },
  {
    pattern: /neurons\s+that\s+fire\s+together\s+wire\s+together/i,
    displayPhrase: 'Neurons that fire together wire together',
    category: 'Idiom',
    plainMeaning: 'When brain cells activate repeatedly at the same time during practice, their connection gets stronger.',
    suggestedAction: 'Use repeated short practice sessions rather than one long reading marathon.',
  },
  {
    pattern: /on\s+the\s+same\s+page/i,
    displayPhrase: 'On the same page',
    category: 'Idiom',
    plainMeaning: 'Everyone understands and agrees on the same plan or instructions.',
    suggestedAction: 'Share a quick 3-bullet summary with teammates or confirm with your instructor.',
  },
  {
    pattern: /rule\s+of\s+thumb/i,
    displayPhrase: 'Rule of thumb',
    category: 'Idiom',
    plainMeaning: 'A practical everyday guideline that usually works well, though not an exact formula.',
    suggestedAction: 'Use it as a helpful starting benchmark when solving problems.',
  },
  {
    pattern: /bahala\s+na/i,
    displayPhrase: 'Bahala na',
    category: 'Taglish Nuance',
    plainMeaning: 'Leaving the outcome to chance when feeling overwhelmed.',
    suggestedAction: 'Replace uncertainty with one tiny 10-minute concrete step you control right now.',
  },
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'have', 'will', 'into',
  'when', 'which', 'their', 'about', 'before', 'after', 'also', 'please', 'must', 'more',
  'than', 'such', 'like', 'just', 'very', 'only', 'over', 'some', 'most', 'each', 'many',
  'being', 'where', 'while', 'during', 'between', 'through', 'because', 'these', 'those',
  'guys', 'lang', 'niyo', 'huwag', 'para', 'dito', 'yung', 'naman', 'kasi', 'pero', 'kaya',
  'note', 'notes', 'class', 'students', 'make', 'sure', 'need', 'should', 'would', 'could',
  'within', 'across', 'rather', 'every', 'single', 'time', 'ahead', 'generally', 'unless',
]);

function detectLanguage(text: string): AbiAnalysisResult['detectedLanguage'] {
  const tagalogHits = (
    text.match(/\b(lang|niyo|huwag|bukas|paki|tayo|mga|para|dito|yung|kasi|naman|pero|po|natin|kayo|mag-|i-cram|nang|ang|sa)\b/gi) || []
  ).length;
  const englishHits = (
    text.match(/\b(the|and|is|are|with|from|before|learning|memory|deadline|quiz|paper|study|focus|students)\b/gi) || []
  ).length;

  if (tagalogHits >= 2 && englishHits >= 3) return 'Taglish (Filipino + English)';
  if (tagalogHits >= 4 && englishHits < 3) return 'Filipino';
  return 'English';
}

function splitIntoSentences(text: string): string[] {
  const cleaned = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

  const lines = cleaned.split('\n').map((l) => l.trim()).filter(Boolean);
  const sentences: string[] = [];

  for (const line of lines) {
    const parts = line.split(/(?<=[.!?])\s+(?=[A-Z0-9"“'(])/);
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.length >= 12) {
        sentences.push(trimmed);
      }
    }
  }
  return sentences;
}

function extractKeyTerms(text: string, limit = 3): string[] {
  const multiWordTerms: string[] = [];
  const capPhrases = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}\b/g) || [];
  for (const phrase of capPhrases) {
    if (!/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Please|Also|Students|Module|Folder|Guys)$/i.test(phrase)) {
      if (!multiWordTerms.includes(phrase)) multiWordTerms.push(phrase);
    }
  }

  const words = (text.match(/\b[a-zA-Z][a-zA-Z-]{4,}\b/g) || [])
    .map((w) => w.toLowerCase())
    .filter((w) => !STOP_WORDS.has(w));

  const counts = new Map<string, number>();
  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1);
  }

  const sortedWords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .map(([w]) => w.charAt(0).toUpperCase() + w.slice(1));

  const combined = [...multiWordTerms, ...sortedWords];
  const unique: string[] = [];
  for (const term of combined) {
    if (!unique.some((u) => u.toLowerCase() === term.toLowerCase())) {
      unique.push(term);
    }
    if (unique.length >= limit) break;
  }
  return unique.length > 0 ? unique : ['Core Idea', 'Key Detail'];
}

function cleanBodyText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

function cleanDocumentTitle(rawHeader: string): string {
  let t = rawHeader
    .replace(/^\s*#{1,3}\s*/, '')
    .replace(/^Hey,?\s*ABI!?\s*[-–—:|]\s*/i, '')
    .replace(/^(?:Sample\s+)?(?:Study|Lecture|Course|Class|Reading)\s+Notes\s*[-–—:|]\s*/i, '')
    .replace(/^Module\s+\d+\s*(?:Briefing)?\s*[-–—:|]\s*/i, '')
    .trim();
  if (!t) t = rawHeader.replace(/^\s*#{1,3}\s*/, '').trim();
  return t;
}

const SELF_CHECK_HEADING_REGEX =
  /^(?:#{1,3}\s*|\d+[.)]\s*)?(?:Quick\s+Self-?Check\b|Self-?Check\s+(?:Prompts|Questions|Review)|Quiz\s+(?:Generation|Prompts|Questions|Check)|Review\s+Questions|Practice\s+Quiz|Answer\s+Key|Check\s+Your\s+Understanding)/i;

interface ParsedDocument {
  title: string;
  sections: Array<{ heading: string; body: string }>;
  selfCheckRaw: string;
}

function parseStructuredDocument(rawText: string, fileName?: string): ParsedDocument {
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim();

  // Split out any "Quick Self-Check Prompts..." / Quiz / Answer Key block first
  const rawLines = normalized.split('\n');
  let quizStartLine = -1;
  for (let i = 0; i < rawLines.length; i += 1) {
    if (SELF_CHECK_HEADING_REGEX.test(rawLines[i].trim())) {
      quizStartLine = i;
      break;
    }
  }

  let studyLines = quizStartLine >= 0 ? rawLines.slice(0, quizStartLine) : [...rawLines];
  let selfCheckRaw = quizStartLine >= 0 ? rawLines.slice(quizStartLine + 1).join('\n').trim() : '';

  // Also catch inline "Quick Self-Check Prompts for Quiz Generation" if glued onto a line
  if (quizStartLine === -1) {
    const joined = studyLines.join('\n');
    const inlineMatch = joined.match(
      /(Quick\s+Self-?Check\s+Prompts(?:\s+for\s+Quiz\s+Generation)?|Self-?Check\s+Questions|Answer\s+Key)\s*[:\-–—]?\s*([\s\S]*)$/i
    );
    if (inlineMatch && typeof inlineMatch.index === 'number') {
      studyLines = joined.slice(0, inlineMatch.index).trim().split('\n');
      selfCheckRaw = inlineMatch[2].trim();
    }
  }

  // Extract & strip top document header line (e.g. "Hey, ABI! - Sample Study Notes: ...")
  let extractedTitle = '';
  while (studyLines.length > 0 && !studyLines[0].trim()) {
    studyLines.shift();
  }

  if (studyLines.length > 0) {
    const first = studyLines[0].trim();
    const isTopDocHeader =
      first.length <= 140 &&
      (/^Hey,?\s*ABI!/i.test(first) ||
        /^(?:Sample\s+)?(?:Study|Lecture|Course|Class)\s+Notes\b/i.test(first) ||
        /^#\s+/.test(first) ||
        (studyLines.length > 1 &&
          !/^\d+[.)]\s+/.test(first) &&
          first.length <= 100 &&
          !/[.!?]$/.test(first) &&
          /^\s*(?:\d+[.)]\s+|#{1,3}\s+)/.test(studyLines.slice(1).find((l) => l.trim()) || '')));

    if (isTopDocHeader) {
      extractedTitle = cleanDocumentTitle(first);
      studyLines.shift();
    } else if (/^Hey,?\s*ABI!\s*[-–—:]\s*[^.!?\n]+/i.test(first)) {
      // Handle rare case where PDF glued top header onto "1. Heading" or sentence 1 without newline
      const gluedBeforeNum = first.match(
        /^(Hey,?\s*ABI!\s*[-–—:]\s*(?:Sample\s+Study\s+Notes\s*:\s*)?.+?)(?=\s+1[.)]\s+[A-Z])/
      );
      const gluedBeforeSentence = first.match(
        /^(Hey,?\s*ABI!\s*[-–—:]\s*(?:Sample\s+Study\s+Notes\s*:\s*)?[A-Z][A-Za-z0-9,&\s-]+?)(?=\s+[A-Z][a-z]+\s+[a-z]+)/
      );
      const glued = gluedBeforeNum || gluedBeforeSentence;
      if (glued) {
        extractedTitle = cleanDocumentTitle(glued[1]);
        studyLines[0] = first.slice(glued[1].length).trim();
      }
    }
  }

  // If an entire document collapsed into 1 line containing "1. ... 2. ... 3. ...", restore section line breaks
  if (studyLines.filter((l) => l.trim()).length === 1) {
    const single = studyLines.join(' ').trim();
    if (/(?:^|\s)1[.)]\s+[A-Z]/.test(single) && /\s2[.)]\s+[A-Z]/.test(single)) {
      studyLines = single
        .replace(/\s+(?=\d+[.)]\s+[A-Z])/g, '\n')
        .split('\n');
    }
  }

  const cleanLines = studyLines.map((l) => l.trim());

  // Pass 1: Strict split by real Markdown (#/##/###) or Numbered (1. / 2. / 3.) headings
  const sections: Array<{ heading: string; bodyLines: string[] }> = [];
  let current: { heading: string; bodyLines: string[] } | null = null;

  const isMarkdownHeading = (line: string): string | null => {
    const m = line.match(/^#{1,3}\s+(?:\d+[.)]\s*)?(.+)$/);
    return m ? m[1].trim() : null;
  };

  const isNumberedHeading = (line: string): { heading: string; inlineBody?: string } | null => {
    const m = line.match(/^\d+[.)]\s+(.+)$/);
    if (!m) return null;
    const rest = m[1].trim();
    // Case A: "1. Cognitive Load Theory: Working memory holds..."
    const colonIdx = rest.indexOf(':');
    if (colonIdx > 2 && colonIdx <= 68 && rest.length > colonIdx + 24) {
      const h = rest.slice(0, colonIdx).trim();
      const b = rest.slice(colonIdx + 1).trim();
      if (!/[.!?]/.test(h)) return { heading: h, inlineBody: b };
    }
    // Case B: Standalone heading line "1. Cognitive Load Theory"
    if (rest.length <= 95 && !/[.!?]$/.test(rest)) {
      return { heading: rest };
    }
    return null;
  };

  const isStandaloneTitleLine = (line: string, nextNonEmpty: string | undefined): boolean => {
    if (!line || !nextNonEmpty) return false;
    if (line.length < 4 || line.length > 76) return false;
    if (/[.!?]$/.test(line)) return false;
    if (/^[-•*]\s/.test(line)) return false;
    if (nextNonEmpty.length < 28) return false;
    // Must start uppercase and look like a heading (mostly short title words)
    return /^[A-Z]/.test(line) && line.split(/\s+/).length <= 10;
  };

  for (let i = 0; i < cleanLines.length; i += 1) {
    const line = cleanLines[i];
    if (!line) continue;

    const mdH = isMarkdownHeading(line);
    if (mdH) {
      current = { heading: mdH, bodyLines: [] };
      sections.push(current);
      continue;
    }

    const numH = isNumberedHeading(line);
    if (numH) {
      current = { heading: numH.heading, bodyLines: numH.inlineBody ? [numH.inlineBody] : [] };
      sections.push(current);
      continue;
    }

    const nextNonEmpty = cleanLines.slice(i + 1).find(Boolean);
    if (sections.length > 0 && isStandaloneTitleLine(line, nextNonEmpty)) {
      current = { heading: line.replace(/:$/, '').trim(), bodyLines: [] };
      sections.push(current);
      continue;
    }

    if (!current) {
      // First line before any heading
      if (isStandaloneTitleLine(line, nextNonEmpty)) {
        current = { heading: line.replace(/:$/, '').trim(), bodyLines: [] };
        sections.push(current);
        continue;
      }
      current = { heading: extractedTitle || 'Core Concept', bodyLines: [] };
      sections.push(current);
    }
    current.bodyLines.push(line);
  }

  const validSections = sections
    .map((s) => ({
      heading: s.heading.trim(),
      body: cleanBodyText(s.bodyLines.join(' ')),
    }))
    .filter((s) => s.body.length > 0);

  // Fallback when text had no explicit headings: split strictly by whole paragraphs (never mid-sentence)
  let finalSections = validSections;
  if (finalSections.length <= 1) {
    const fullBody = cleanLines.join('\n').trim();
    const paragraphs = fullBody
      .split(/\n{2,}/)
      .map((p) => cleanBodyText(p))
      .filter((p) => p.length >= 16);

    if (paragraphs.length >= 2) {
      finalSections = paragraphs.map((p, idx) => {
        const terms = extractKeyTerms(p, 2);
        return {
          heading: terms.length > 0 ? terms.join(' & ') : `Section ${idx + 1}`,
          body: p,
        };
      });
    } else if (finalSections.length === 0 && fullBody) {
      finalSections = [
        {
          heading: extractedTitle || 'Study Overview',
          body: cleanBodyText(fullBody),
        },
      ];
    }
  }

  if (!extractedTitle) {
    if (fileName) {
      extractedTitle = fileName
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\bHey\s+ABI\b/gi, '')
        .replace(/\bv\d+\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    }
    if (!extractedTitle || extractedTitle.length < 4) {
      extractedTitle = finalSections[0]?.heading || 'Study Notes';
    }
  }

  return {
    title: extractedTitle,
    sections: finalSections,
    selfCheckRaw,
  };
}

function parseSelfCheckQuiz(
  selfCheckRaw: string,
  sections: Array<{ heading: string; body: string }>
): QuizQuestion[] {
  if (!selfCheckRaw.trim()) return [];

  const lines = selfCheckRaw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const qaPairs: Array<{ q: string; a: string }> = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // Pattern 1: "1. What is ...? (Answer: ...)" or "Q: ... Answer: ..."
    const inlineQA = line.match(
      /^(?:[-•*]|\d+[.)]|Q\d*[:.)])?\s*(.+?\?)\s*(?:\(?\s*(?:Answer|Ans)\s*[:\-–—]\s*(.+?)\)?)?$/i
    );
    if (inlineQA) {
      const question = inlineQA[1].trim();
      let answer = inlineQA[2]?.trim() || '';
      if (!answer && i + 1 < lines.length && /^(?:Answer|Ans)\s*[:\-–—]/i.test(lines[i + 1])) {
        answer = lines[i + 1].replace(/^(?:Answer|Ans)\s*[:\-–—]\s*/i, '').trim();
        i += 1;
      }
      // Stitch any wrapped continuation lines belonging to this answer
      while (
        answer &&
        i + 1 < lines.length &&
        !/^(?:[-•*]|\d+[.)]|Q\d*[:.)])\s*/i.test(lines[i + 1]) &&
        !/\?/.test(lines[i + 1])
      ) {
        answer = `${answer} ${lines[i + 1]}`.replace(/\)\s*$/, '').trim();
        i += 1;
      }
      if (question.length >= 10) {
        qaPairs.push({ q: question, a: answer });
      }
    }
  }

  if (qaPairs.length === 0) return [];

  return qaPairs.slice(0, 4).map((pair, idx) => {
    const matchedSection =
      sections.find((s) =>
        pair.q
          .toLowerCase()
          .split(/\W+/)
          .filter((w) => w.length > 4)
          .some((w) => s.heading.toLowerCase().includes(w) || s.body.toLowerCase().includes(w))
      ) || sections[idx % Math.max(1, sections.length)];

    const correctAnswer =
      pair.a ||
      (matchedSection
        ? matchedSection.body.split(/(?<=[.!?])\s+/)[0]
        : 'Review the key concept from this section.');

    const otherSections = sections.filter((s) => s !== matchedSection);
    const distractor1 = otherSections[0]
      ? `It only applies to ${otherSections[0].heading.toLowerCase()} without connecting to this concept.`
      : 'Relying on passive cramming at the last minute instead of structured review.';
    const distractor2 = otherSections[1]
      ? `It replaces ${otherSections[1].heading.toLowerCase()} with unformatted walls of text.`
      : 'Skipping active recall and reading dense pages without breaks.';

    return {
      id: `q-sc-${idx + 1}`,
      question: pair.q,
      options: [correctAnswer, distractor1, distractor2],
      correctIndex: 0,
      supportiveExplanation: matchedSection
        ? `Spot on! That connects directly to "${matchedSection.heading}".`
        : 'Awesome recall! You connected that concept cleanly.',
      gentleHint: matchedSection
        ? `Check card "${matchedSection.heading}" for a helpful clue.`
        : 'Look back at the main idea in your study cards and try again.',
    };
  });
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalIso(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:00`;
}

function formatReadableDate(date: Date): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()} • ${h12}:${pad2(minutes)} ${ampm}`;
}

function parseTimeFromSnippet(snippet: string, defaultHour = 17, defaultMin = 0): { hour: number; minute: number } {
  const match = snippet.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!match) return { hour: defaultHour, minute: defaultMin };
  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  return { hour, minute };
}

function resolveDateFromText(snippet: string, baseDate: Date, fallbackDaysAhead: number): Date {
  const monthsMap: Record<string, number> = {
    jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
    may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7,
    sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
  };
  const daysMap: Record<string, number> = {
    sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
    wednesday: 3, wed: 3, thursday: 4, thu: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
  };

  const { hour, minute } = parseTimeFromSnippet(snippet, 17, 0);
  const result = new Date(baseDate);
  result.setSeconds(0, 0);

  if (/\b(tomorrow|bukas)\b/i.test(snippet)) {
    result.setDate(result.getDate() + 1);
    result.setHours(hour, minute, 0, 0);
    return result;
  }

  const monthDayMatch = snippet.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})\b/i);
  if (monthDayMatch) {
    const m = monthsMap[monthDayMatch[1].toLowerCase()];
    const d = parseInt(monthDayMatch[2], 10);
    result.setMonth(m, d);
    if (result.getTime() < baseDate.getTime() - 24 * 3600 * 1000) {
      result.setFullYear(result.getFullYear() + 1);
    }
    result.setHours(hour, minute, 0, 0);
    return result;
  }

  const weekdayMatch = snippet.match(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i);
  if (weekdayMatch) {
    const targetDay = daysMap[weekdayMatch[1].toLowerCase()];
    let diff = (targetDay - baseDate.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    result.setDate(result.getDate() + diff);
    result.setHours(hour, minute, 0, 0);
    return result;
  }

  result.setDate(result.getDate() + fallbackDaysAhead);
  result.setHours(hour, minute, 0, 0);
  return result;
}

function extractDeadlines(text: string, baseDate: Date): DeadlineItem[] {
  const sentences = splitIntoSentences(text);
  const deadlines: DeadlineItem[] = [];

  const dateCueRegex = /\b(due|by|deadline|submit|uploaded|quiz|exam|paper|lab|slides|map|tomorrow|bukas|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i;

  // Also break compound clauses joined by ", and " or " before the " when multiple dates appear in one sentence
  const candidateClauses: string[] = [];
  for (const s of sentences) {
    if (!dateCueRegex.test(s)) continue;
    const subParts = s.split(/(?:,\s+and\s+|\s+so\s+we\s+can\s+touch\s+base\s+before\s+the\s+)/i);
    for (const part of subParts) {
      if (/\b(tomorrow|bukas|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{1,2}:\d{2}\s*(?:AM|PM))\b/i.test(part)) {
        candidateClauses.push(part.trim());
      }
    }
  }

  const seenTitles = new Set<string>();
  candidateClauses.forEach((clause, idx) => {
    const dueDate = resolveDateFromText(clause, baseDate, idx + 2);
    const startDate = new Date(dueDate.getTime() - 45 * 60 * 1000);

    let title = 'Study Milestone';
    if (/reflection\s+paper/i.test(clause)) title = '1-Page Reflection Paper';
    else if (/group\s+topic|ballpark/i.test(clause)) title = 'Send Group Topic Idea (Messenger)';
    else if (/mini-?quiz/i.test(clause)) title = 'Cognitive Load Mini-Quiz';
    else if (/concept\s+map/i.test(clause)) title = 'Pre-Lab Concept Map';
    else if (/lab\s+session|annotated/i.test(clause)) title = 'Annotated Abstracts & Lab Session';
    else if (/walkthrough\s+slides|slides/i.test(clause)) title = '5-Minute Peer Walkthrough Slides';
    else if (/quiz|exam|midterm|test/i.test(clause)) title = 'Upcoming Quiz / Assessment';
    else if (/paper|essay|report/i.test(clause)) title = 'Written Assignment Submission';
    else if (/lab|experiment/i.test(clause)) title = 'Lab Preparation & Check-In';
    else if (/presentation|slides|demo/i.test(clause)) title = 'Presentation / Slides Upload';
    else {
      const terms = extractKeyTerms(clause, 2);
      title = `Deliverable: ${terms.join(' ')}`;
    }

    if (seenTitles.has(title)) return;
    seenTitles.add(title);

    const hoursAway = (dueDate.getTime() - baseDate.getTime()) / (1000 * 3600);
    const priority: DeadlineItem['priority'] =
      hoursAway <= 48 ? 'Priority' : hoursAway <= 120 ? 'Upcoming' : 'Gentle';

    deadlines.push({
      id: `dl-${idx + 1}`,
      title,
      dueDateLabel: formatReadableDate(dueDate),
      isoStart: toLocalIso(startDate),
      isoEnd: toLocalIso(dueDate),
      priority,
      deliverable: cleanBodyText(clause).slice(0, 145) + (clause.length > 145 ? '…' : ''),
    });
  });

  if (deadlines.length === 0) {
    const target = new Date(baseDate);
    target.setDate(target.getDate() + 2);
    target.setHours(18, 0, 0, 0);
    const start = new Date(target.getTime() - 30 * 60 * 1000);
    deadlines.push({
      id: 'dl-1',
      title: 'Self-Paced Review Check-In',
      dueDateLabel: formatReadableDate(target),
      isoStart: toLocalIso(start),
      isoEnd: toLocalIso(target),
      priority: 'Gentle',
      deliverable: 'Review simplified chunks and complete the 3-question active-recall check.',
    });
  }

  return deadlines.sort((a, b) => a.isoEnd.localeCompare(b.isoEnd));
}

function buildStudySprints(chunks: StudyChunk[], deadlines: DeadlineItem[], baseDate: Date): StudySprint[] {
  const sprints: StudySprint[] = [];
  const firstStart = new Date(baseDate);
  firstStart.setMinutes(0, 0, 0);
  firstStart.setHours(Math.min(20, Math.max(firstStart.getHours() + 1, 16)));

  const templates = [
    {
      title: `Sprint 1: Easy Entry — Read Chunks 1–${Math.min(2, chunks.length)}`,
      duration: 15,
      dayOffset: 0,
      hourOffset: 0,
      focusGoal: `Listen to or read the first ${Math.min(2, chunks.length)} cards and highlight 2 anchor terms.`,
      breakSuggestion: '5-min stretch, water sip, and look away from the screen.',
    },
    {
      title: `Sprint 2: Draft & Map Key Ideas (${deadlines[0]?.title || 'Main Task'})`,
      duration: 20,
      dayOffset: 0,
      hourOffset: 1,
      focusGoal: deadlines[0]
        ? `Create a rough 3-bullet outline for "${deadlines[0].title}" — perfection not required.`
        : 'Summarize the remaining chunks in your own words (3 short bullets).',
      breakSuggestion: '5-min walk around the room or calm music pause.',
    },
    {
      title: 'Sprint 3: Low-Anxiety Active Recall Check',
      duration: 15,
      dayOffset: 1,
      hourOffset: 0,
      focusGoal: 'Complete the 3-question active-recall quiz and review any decoded subtext cues.',
      breakSuggestion: 'Celebrate finishing a review loop with a 10-min guilt-free break.',
    },
  ];

  templates.forEach((tpl, i) => {
    const start = new Date(firstStart);
    start.setDate(start.getDate() + tpl.dayOffset);
    start.setHours(Math.min(21, firstStart.getHours() + tpl.hourOffset), i === 1 ? 30 : 0, 0, 0);
    const end = new Date(start.getTime() + tpl.duration * 60 * 1000);

    sprints.push({
      id: `sprint-${i + 1}`,
      title: tpl.title,
      durationMinutes: tpl.duration,
      suggestedStartIso: toLocalIso(start),
      suggestedEndIso: toLocalIso(end),
      suggestedLabel: `${formatReadableDate(start)} (${tpl.duration} min)`,
      focusGoal: tpl.focusGoal,
      breakSuggestion: tpl.breakSuggestion,
    });
  });

  return sprints;
}

function buildQuiz(text: string, chunks: StudyChunk[], deadlines: DeadlineItem[]): QuizQuestion[] {
  const lower = text.toLowerCase();

  if (lower.includes('cognitive load') && lower.includes('working memory')) {
    return [
      {
        id: 'q-1',
        question: 'In Cognitive Load Theory, what happens when extraneous load (like cluttered walls of text) is too high?',
        options: [
          'It crowds out germane load, making it harder to build lasting memories.',
          'It permanently increases working memory capacity past 10 items.',
          'It replaces the need for spaced retrieval practice.',
        ],
        correctIndex: 0,
        supportiveExplanation: 'Spot on! Reducing visual clutter frees up mental space (germane load) so your brain can actually understand and store the lesson.',
        gentleHint: 'Think about what "extraneous" (extra distraction) does to a small workspace like working memory.',
      },
      {
        id: 'q-2',
        question: 'Which study trio does the lesson recommend to lower overload and boost retention?',
        options: [
          'Cramming overnight, silent rereading, and long unformatted paragraphs.',
          'Chunking, dual coding (simple visuals + short text), and spaced retrieval practice.',
          'Memorizing definitions word-for-word without examples.',
        ],
        correctIndex: 1,
        supportiveExplanation: 'Nice work! Breaking ideas into small chunks, pairing visuals with short text, and gentle recall quizzes all protect working memory.',
        gentleHint: 'Look back at Chunk 2 — it names three brain-friendly study strategies.',
      },
      {
        id: 'q-3',
        question: 'What does your instructor actually mean by asking for a "ballpark figure" of your group topic by tomorrow at 6:00 PM?',
        options: [
          'A fully finished final draft with references already formatted.',
          'A rough, early topic idea so you can check in before the quiz.',
          'A mathematical calculation of your midterm score.',
        ],
        correctIndex: 1,
        supportiveExplanation: 'Exactly right! "Ballpark figure" simply means a rough estimate or early idea — no need to overthink or make it perfect yet.',
        gentleHint: 'Check the Subtext Decoder card for "Ballpark figure" — it is an idiom for a rough idea.',
      },
    ];
  }

  if (lower.includes('neuroplasticity') && lower.includes('synaptic pruning')) {
    return [
      {
        id: 'q-1',
        question: 'How do Long-Term Potentiation (LTP) and synaptic pruning work differently?',
        options: [
          'LTP strengthens pathways you use often, while synaptic pruning clears away weak, rarely used connections.',
          'LTP removes unused synapses, while synaptic pruning forces neurons to fire faster.',
          'Both processes only happen while taking written exams.',
        ],
        correctIndex: 0,
        supportiveExplanation: 'Great recall! LTP builds up the pathways you practice, and pruning keeps the brain tidy and efficient by trimming unused ones.',
        gentleHint: 'Compare "strengthens frequently activated pathways" with "eliminates weak or rarely used synapses."',
      },
      {
        id: 'q-2',
        question: 'Why does slow-wave sleep matter for learning according to the briefing?',
        options: [
          'It replays hippocampal memory traces and stabilizes them in the neocortex.',
          'It erases short-term memories so you start fresh every morning.',
          'It replaces the need to annotate lab abstracts before class.',
        ],
        correctIndex: 0,
        supportiveExplanation: 'You got it! Deep sleep acts like a save button, helping move fragile new memories into stable long-term storage.',
        gentleHint: 'Think about the gatekeeping role of sleep consolidation mentioned near the end of the first paragraph.',
      },
      {
        id: 'q-3',
        question: 'According to the "in a nutshell" cue, what should you prioritize most for this module?',
        options: [
          'Memorizing every single neurotransmitter name on a chart.',
          'Contrasting LTP with synaptic pruning and using active recall.',
          'Waiting until Thursday evening to open the abstracts.',
        ],
        correctIndex: 1,
        supportiveExplanation: 'Spot on! Spotting cues like "in a nutshell" saves energy by showing you the exact comparison the instructor values most.',
        gentleHint: 'Re-read the sentence starting with "In a nutshell" — it tells you what to focus on vs. skip.',
      },
    ];
  }

  // Dynamic active-recall quiz generator for arbitrary user-pasted text
  const firstChunk = chunks[0];
  const secondChunk = chunks[1] || chunks[0];
  const mainTerm = firstChunk?.keyTerms[0] || 'the core concept';
  const secondaryTerm = secondChunk?.keyTerms[0] || 'key details';
  const topDeadline = deadlines[0];

  return [
    {
      id: 'q-1',
      question: `Which statement best matches the main idea of "${firstChunk?.title || 'Section 1'}"?`,
      options: [
        firstChunk?.takeaway || 'Focus on the core concept introduced at the start of the notes.',
        'Skip all key terms and focus only on formatting the page.',
        'Ignore the opening overview because it does not connect to the rest of the lesson.',
      ],
      correctIndex: 0,
      supportiveExplanation: `Well done! Grounding yourself in "${mainTerm}" first makes the rest of the notes much easier to connect.`,
      gentleHint: `Revisit Chunk 1 and look closely at the takeaway about "${mainTerm}".`,
    },
    {
      id: 'q-2',
      question: `Which anchor term appears as a key focus in your study notes?`,
      options: [
        `${secondaryTerm} (connected to ${secondChunk?.title || 'your second chunk'})`,
        'Unrelated historical trivia not mentioned in the text',
        'A timed speed-reading requirement',
      ],
      correctIndex: 0,
      supportiveExplanation: `Nice recall! Recognizing anchor terms like "${secondaryTerm}" helps trigger the full explanation without memorizing long paragraphs.`,
      gentleHint: `Check the highlighted teal tags on your simplified cards for "${secondaryTerm}".`,
    },
    {
      id: 'q-3',
      question: topDeadline
        ? `What is the calmest next step for "${topDeadline.title}" (${topDeadline.dueDateLabel})?`
        : 'What is the most dyslexia-friendly way to review these notes next?',
      options: [
        'Start with a short 15-minute micro-sprint and confirm a calendar reminder.',
        'Wait until the final hour and reread everything in one big wall of text.',
        'Skip active recall and avoid breaking tasks into steps.',
      ],
      correctIndex: 0,
      supportiveExplanation: 'Exactly right! Short 15–20 minute sprints with explicit breaks reduce overwhelm and build steady momentum.',
      gentleHint: 'Think about how Hey, Abi turns big deadlines into small, manageable sprints.',
    },
  ];
}

function buildStudyGuideMarkdown(
  title: string,
  summary: string,
  chunks: StudyChunk[],
  subtextItems: SubtextItem[],
  deadlines: DeadlineItem[],
  sprints: StudySprint[],
  visualNoteInsight?: string
): string {
  const lines: string[] = [
    `# ${title} — Hey, Abi Study Guide`,
    '',
    '> Support Tool Only • Non-Diagnostic • Learner-Confirmed Export • Ephemeral Session',
    '',
    `## Gentle Overview`,
    summary,
    '',
  ];

  if (visualNoteInsight) {
    lines.push('## Attached Note / Slide Image', `- ${visualNoteInsight}`, '');
  }

  lines.push('## Simplified Study Chunks');
  chunks.forEach((c, idx) => {
    lines.push(`### ${idx + 1}. ${c.title} (~${c.estimatedMinutes} min)`);
    lines.push(c.summary);
    lines.push(`- **Key Terms:** ${c.keyTerms.join(', ')}`);
    lines.push(`- **Remember:** ${c.takeaway}`);
    lines.push('');
  });

  if (subtextItems.length > 0) {
    lines.push('## Decoded Idioms & Subtext');
    subtextItems.forEach((s) => {
      lines.push(`- **"${s.originalPhrase}"** _(${s.category})_ → ${s.plainMeaning} *Next step: ${s.suggestedAction}*`);
    });
    lines.push('');
  }

  lines.push('## Deadlines & Deliverables Checklist');
  deadlines.forEach((d) => {
    lines.push(`- [ ] **${d.title}** — ${d.dueDateLabel} (${d.priority})`);
    lines.push(`  - Details: ${d.deliverable}`);
  });
  lines.push('');

  lines.push('## Calm Study Sprints');
  sprints.forEach((sp) => {
    lines.push(`- [ ] **${sp.title}** — ${sp.suggestedLabel}`);
    lines.push(`  - Focus: ${sp.focusGoal}`);
    lines.push(`  - Break: ${sp.breakSuggestion}`);
  });

  return lines.join('\n');
}

export function runDeterministicAnalysis(
  rawText: string,
  attachedImage?: AttachedImage | null
): AbiAnalysisResult {
  const baseDate = new Date();
  const cleanText = rawText.trim() || attachedImage?.extractedText?.trim() || '';
  const effectiveText =
    cleanText ||
    (attachedImage
      ? `Uploaded study file: ${attachedImage.name}. Review the attached ${attachedImage.kind === 'pdf' ? 'PDF document' : 'study file'} in calm 15-minute blocks, write 3 key ideas in your own words, and schedule a quick recall check.`
      : 'Upload a study file or paste notes to split them into calm, bite-sized study cards.');

  const detectedLanguage = detectLanguage(effectiveText);
  const parsed = parseStructuredDocument(effectiveText, attachedImage?.name);

  const chunks: StudyChunk[] = parsed.sections.map((sec, idx) => {
    const terms = extractKeyTerms(`${sec.heading} ${sec.body}`, 3);
    const firstSentence = sec.body.split(/(?<=[.!?])\s+/)[0] || sec.body;
    const takeaway =
      firstSentence.length <= 130 ? firstSentence : `${firstSentence.slice(0, 127).trim()}…`;
    return {
      id: `chunk-${idx + 1}`,
      title: sec.heading,
      summary: sec.body,
      keyTerms: terms,
      takeaway,
      estimatedMinutes: Math.max(1, Math.min(4, Math.ceil(sec.body.split(/\s+/).length / 45))),
    };
  });

  // Decode idioms, Taglish nuances, and implicit expectations (kept for study guide / subtext)
  const subtextItems: SubtextItem[] = [];
  for (const rule of SUBTEXT_RULES) {
    if (rule.pattern.test(effectiveText)) {
      subtextItems.push({
        id: `sub-${subtextItems.length + 1}`,
        originalPhrase: rule.displayPhrase,
        category: rule.category,
        plainMeaning: rule.plainMeaning,
        suggestedAction: rule.suggestedAction,
      });
    }
  }

  const deadlines = extractDeadlines(effectiveText, baseDate);
  const studySprints = buildStudySprints(chunks, deadlines, baseDate);

  // Route self-check prompts strictly to Quiz view when present in uploaded document
  const parsedQuiz = parseSelfCheckQuiz(parsed.selfCheckRaw, parsed.sections);
  const quiz =
    parsedQuiz.length > 0 ? parsedQuiz : buildQuiz(effectiveText, chunks, deadlines);

  const visualNoteInsight =
    attachedImage && !cleanText
      ? `Uploaded "${attachedImage.name}" ready for review.`
      : undefined;

  const summary =
    chunks[0]?.takeaway ||
    `Clean study breakdown for ${parsed.title}.`;

  const studyGuideMarkdown = buildStudyGuideMarkdown(
    parsed.title,
    summary,
    chunks,
    subtextItems,
    deadlines,
    studySprints,
    visualNoteInsight
  );

  return {
    mode: 'deterministic',
    model: 'Deterministic Local Parser (Offline-Ready)',
    generatedAt: new Date().toISOString(),
    title: parsed.title,
    summary,
    detectedLanguage,
    chunks,
    subtextItems,
    quiz,
    deadlines,
    studySprints,
    studyGuideMarkdown,
    visualNoteInsight,
  };
}
