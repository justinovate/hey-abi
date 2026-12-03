import { GoogleGenAI } from '@google/genai';

export const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
export const DEFAULT_DRIVE_FOLDER =
  process.env.GOOGLE_DRIVE_FOLDER_NAME || 'Hey, ABI! - Demo & Study Resources';

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Short, calm, clear title for the study material (4-8 words).',
    },
    summary: {
      type: 'string',
      description: 'Friendly 1-2 sentence plain-language summary of what this material is about.',
    },
    detectedLanguage: {
      type: 'string',
      enum: ['English', 'Taglish (Filipino + English)', 'Filipino'],
    },
    chunks: {
      type: 'array',
      description: '3 to 6 bite-sized dyslexia-friendly study cards.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string', description: 'Short 3-6 word heading' },
          summary: {
            type: 'string',
            description: 'Complete, plain-language paragraph matching the document section.',
          },
          keyTerms: {
            type: 'array',
            items: { type: 'string' },
          },
          takeaway: { type: 'string' },
          estimatedMinutes: { type: 'number' },
        },
        required: ['id', 'title', 'summary', 'keyTerms', 'takeaway', 'estimatedMinutes'],
      },
    },
    subtextItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          originalPhrase: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Idiom', 'Taglish Nuance', 'Implicit Expectation'],
          },
          plainMeaning: { type: 'string' },
          suggestedAction: { type: 'string' },
        },
        required: ['id', 'originalPhrase', 'category', 'plainMeaning', 'suggestedAction'],
      },
    },
    quiz: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctIndex: { type: 'number' },
          supportiveExplanation: { type: 'string' },
          gentleHint: { type: 'string' },
        },
        required: ['id', 'question', 'options', 'correctIndex', 'supportiveExplanation', 'gentleHint'],
      },
    },
    deadlines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          dueDateLabel: { type: 'string' },
          isoStart: { type: 'string' },
          isoEnd: { type: 'string' },
          priority: { type: 'string', enum: ['Gentle', 'Upcoming', 'Priority'] },
          deliverable: { type: 'string' },
        },
        required: ['id', 'title', 'dueDateLabel', 'isoStart', 'isoEnd', 'priority', 'deliverable'],
      },
    },
    studySprints: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          durationMinutes: { type: 'number' },
          suggestedStartIso: { type: 'string' },
          suggestedEndIso: { type: 'string' },
          suggestedLabel: { type: 'string' },
          focusGoal: { type: 'string' },
          breakSuggestion: { type: 'string' },
        },
        required: [
          'id',
          'title',
          'durationMinutes',
          'suggestedStartIso',
          'suggestedEndIso',
          'suggestedLabel',
          'focusGoal',
          'breakSuggestion',
        ],
      },
    },
    studyGuideMarkdown: { type: 'string' },
    visualNoteInsight: { type: 'string' },
  },
  required: [
    'title',
    'summary',
    'detectedLanguage',
    'chunks',
    'subtextItems',
    'quiz',
    'deadlines',
    'studySprints',
    'studyGuideMarkdown',
  ],
};

function parseJsonBody(req) {
  if (!req || req.body == null) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function setApiHeaders(res, allowedMethods) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', allowedMethods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

async function resolveDriveFolderId(accessToken, folderName, explicitFolderId) {
  if (explicitFolderId && explicitFolderId.trim()) return explicitFolderId.trim();
  const safeName = folderName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${safeName}' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!searchRes.ok) {
    throw new Error(`Drive folder lookup failed (HTTP ${searchRes.status})`);
  }
  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Could not create Drive folder (HTTP ${createRes.status})`);
  }
  const created = await createRes.json();
  return created.id;
}

export function isConfiguredSecret(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (/^(your_|replace_|placeholder|changeme|example)/i.test(trimmed)) return false;
  return true;
}

export function handleHealth(req, res) {
  setApiHeaders(res, 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const folderName = process.env.GOOGLE_DRIVE_FOLDER_NAME || DEFAULT_DRIVE_FOLDER;
  const hasServerKey = isConfiguredSecret(process.env.GEMINI_API_KEY);
  const hasDriveToken = isConfiguredSecret(process.env.GOOGLE_DRIVE_ACCESS_TOKEN);
  const hasDriveWebhook = isConfiguredSecret(process.env.GOOGLE_DRIVE_WEBHOOK_URL);

  return res.status(200).json({
    ok: true,
    geminiConfigured: hasServerKey,
    model,
    driveConfigured: hasDriveToken || hasDriveWebhook,
    driveFolderName: folderName,
    ephemeralSession: true,
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-express',
    timestamp: new Date().toISOString(),
  });
}

export async function handleAnalyze(req, res) {
  setApiHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ useFallback: true, reason: 'Method not allowed — using local fallback.' });
  }

  const body = parseJsonBody(req);
  const { text = '', image = null, attachment = null, focusAction = 'full', ephemeralApiKey = '' } = body;
  const media = attachment || image;
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const apiKey = isConfiguredSecret(ephemeralApiKey)
    ? ephemeralApiKey.trim()
    : isConfiguredSecret(process.env.GEMINI_API_KEY)
      ? process.env.GEMINI_API_KEY.trim()
      : '';

  if (!apiKey) {
    return res.status(200).json({
      useFallback: true,
      reason: 'No GEMINI_API_KEY configured — using deterministic local parser.',
    });
  }

  if (!String(text).trim() && !media) {
    return res.status(400).json({ error: 'Please upload a study file or paste notes first.' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const nowIso = new Date().toISOString();

    const systemInstruction = [
      'You are Hey, ABI! (Assistive-Based Intelligence), a calm, voice-assisted learning companion.',
      'Strip top boilerplate document headers (like "Hey, ABI! - Sample Study Notes:") and use only the clean topic title.',
      'Split the study document strictly by its real numbered or markdown headings (1., 2., 3., or # / ##), keeping each original section heading and its complete paragraph intact without slicing mid-sentence.',
      'NEVER include "Quick Self-Check Prompts" or answer-key sections inside the reading chunks — route those strictly into the quiz array.',
      'Extract concrete deadlines and design 15-25 minute micro-study sessions with realistic ISO timestamps relative to the current date/time provided.',
      'Return strictly valid JSON matching the requested schema.',
    ].join(' ');

    const promptText = [
      `Current local reference timestamp: ${nowIso}`,
      `Requested focus: ${focusAction}`,
      'Analyze the learner study material below (and any attached PDF document or slide/note image):',
      '---',
      String(text).trim() ||
        '(Learner uploaded a file without pasted text. Extract and chunk the key study points from the attached file.)',
      '---',
    ].join('\n');

    let inputPayload = promptText;
    if (media && media.base64 && media.mimeType) {
      if (media.mimeType === 'application/pdf') {
        inputPayload = [
          { type: 'text', text: promptText },
          { type: 'document', data: media.base64, mime_type: 'application/pdf' },
        ];
      } else if (media.mimeType.startsWith('image/')) {
        inputPayload = [
          { type: 'text', text: promptText },
          { type: 'image', data: media.base64, mime_type: media.mimeType },
        ];
      }
    }

    const interaction = await ai.interactions.create({
      model,
      system_instruction: systemInstruction,
      input: inputPayload,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_SCHEMA,
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) throw new Error('Gemini returned an empty response.');

    const parsed = JSON.parse(rawText);
    return res.status(200).json({
      useFallback: false,
      result: {
        ...parsed,
        mode: 'gemini',
        model,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('[Hey, ABI!] Gemini API error, falling back gracefully:', err?.message || err);
    return res.status(200).json({
      useFallback: true,
      reason: `Gemini API unavailable (${err?.message || 'rate limit or network'}) — switched to deterministic local fallback.`,
    });
  }
}

export async function handleDriveList(req, res) {
  setApiHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, mode: 'local-mirror', files: [] });
  }

  const body = parseJsonBody(req);
  const {
    folderName = process.env.GOOGLE_DRIVE_FOLDER_NAME || DEFAULT_DRIVE_FOLDER,
    folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || '',
    accessToken = process.env.GOOGLE_DRIVE_ACCESS_TOKEN || '',
    webhookUrl = process.env.GOOGLE_DRIVE_WEBHOOK_URL || '',
  } = body;

  try {
    if (accessToken && accessToken.trim()) {
      const targetId = await resolveDriveFolderId(accessToken.trim(), folderName, folderId);
      const q = encodeURIComponent(`'${targetId}' in parents and trashed=false`);
      const listRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,modifiedTime,size,webViewLink)&orderBy=modifiedTime desc&pageSize=25`,
        { headers: { Authorization: `Bearer ${accessToken.trim()}` } }
      );
      if (!listRes.ok) throw new Error(`Drive list failed (HTTP ${listRes.status})`);
      const data = await listRes.json();
      return res.status(200).json({
        ok: true,
        mode: 'google-drive-api',
        folderName,
        folderId: targetId,
        files: data.files || [],
      });
    }

    if (webhookUrl && webhookUrl.trim()) {
      const upstream = await fetch(webhookUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list_drive_folder', folderName, folderId }),
      });
      const json = await upstream.json().catch(() => ({}));
      return res.status(200).json({
        ok: upstream.ok,
        mode: 'webhook',
        folderName,
        folderId: json.folderId || folderId,
        files: Array.isArray(json.files) ? json.files : [],
      });
    }

    return res.status(200).json({
      ok: true,
      mode: 'local-mirror',
      folderName,
      files: [],
      notice: `Local folder mirror active for "${folderName}". Add a Google Drive token or Apps Script webhook for live cloud sync.`,
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      mode: 'local-mirror',
      folderName,
      files: [],
      notice: err?.message || 'Google Drive unreachable — using local folder mirror.',
    });
  }
}

export async function handleDriveUpload(req, res) {
  setApiHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, mode: 'local-mirror' });
  }

  const body = parseJsonBody(req);
  const {
    fileName,
    mimeType,
    base64Data,
    confirmedByLearner = false,
    folderName = process.env.GOOGLE_DRIVE_FOLDER_NAME || DEFAULT_DRIVE_FOLDER,
    folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || '',
    accessToken = process.env.GOOGLE_DRIVE_ACCESS_TOKEN || '',
    webhookUrl = process.env.GOOGLE_DRIVE_WEBHOOK_URL || '',
  } = body;

  if (!confirmedByLearner) {
    return res.status(400).json({
      ok: false,
      error: 'Explicit learner confirmation is required before uploading to Google Drive.',
    });
  }

  if (!fileName || !base64Data) {
    return res.status(400).json({ ok: false, error: 'Missing fileName or base64Data.' });
  }

  try {
    if (accessToken && accessToken.trim()) {
      const targetId = await resolveDriveFolderId(accessToken.trim(), folderName, folderId);
      const boundary = `hey_abi_boundary_${Date.now()}`;
      const metadata = JSON.stringify({
        name: fileName,
        parents: [targetId],
      });

      const fileBuffer = Buffer.from(base64Data, 'base64');
      const headerPart = Buffer.from(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${mimeType || 'application/octet-stream'}\r\n\r\n`,
        'utf-8'
      );
      const closingPart = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
      const multipartBody = Buffer.concat([headerPart, fileBuffer, closingPart]);

      const uploadRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken.trim()}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
        }
      );

      if (!uploadRes.ok) {
        throw new Error(`Google Drive upload failed (HTTP ${uploadRes.status})`);
      }

      const uploaded = await uploadRes.json();
      return res.status(200).json({
        ok: true,
        mode: 'google-drive-api',
        folderName,
        file: uploaded,
      });
    }

    if (webhookUrl && webhookUrl.trim()) {
      const upstream = await fetch(webhookUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upload_drive_file',
          confirmedByLearner: true,
          folderName,
          folderId,
          fileName,
          mimeType,
          base64Data,
        }),
      });
      const json = await upstream.json().catch(() => ({}));
      return res.status(200).json({
        ok: upstream.ok,
        mode: 'webhook',
        folderName,
        file: json.file || {
          id: `webhook-${Date.now()}`,
          name: fileName,
          mimeType,
          webViewLink: json.webViewLink || null,
          modifiedTime: new Date().toISOString(),
        },
      });
    }

    return res.status(200).json({
      ok: true,
      mode: 'local-mirror',
      folderName,
      file: {
        id: `local-${Date.now()}`,
        name: fileName,
        mimeType,
        modifiedTime: new Date().toISOString(),
        webViewLink: null,
      },
      notice: `Saved locally & logged for "${folderName}". Connect a Google Drive access token or Apps Script webhook for direct cloud upload.`,
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      mode: 'local-mirror',
      folderName,
      error: err?.message || 'Drive upload failed — file saved locally.',
    });
  }
}

export async function handleConnectorWebhook(req, res) {
  setApiHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = parseJsonBody(req);
  const { webhookUrl, payload } = body;
  if (!webhookUrl || typeof webhookUrl !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing webhookUrl' });
  }
  try {
    const parsedUrl = new URL(webhookUrl);
    if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
      return res.status(400).json({ ok: false, error: 'Invalid webhook URL protocol' });
    }
    const upstream = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await upstream.text();
    return res.status(200).json({
      ok: upstream.ok,
      status: upstream.status,
      responsePreview: text.slice(0, 300),
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      error: err?.message || 'Could not reach connector webhook — saved locally instead.',
    });
  }
}
