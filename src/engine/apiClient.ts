import {
  AbiAnalysisResult,
  AttachedFile,
  DriveConfig,
  DriveFileEntry,
} from '../types/abi';
import { runDeterministicAnalysis } from './deterministicEngine';
import {
  createDriveFileEntry,
  DEFAULT_DRIVE_FOLDER_NAME,
  normalizeAnalysisResult,
} from '../types/abiDefaults';

export interface BackendHealth {
  reachable: boolean;
  geminiConfigured: boolean;
  model: string;
  driveConfigured: boolean;
  driveFolderName: string;
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchBackendHealth(): Promise<BackendHealth> {
  try {
    const res = await fetchJsonWithTimeout('/api/health', { method: 'GET' }, 4500);
    if (!res.ok) throw new Error('Health check failed');
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) throw new Error('Non-JSON health response');
    const data = await res.json();
    return {
      reachable: true,
      geminiConfigured: Boolean(data.geminiConfigured),
      model: data.model || 'gemini-4-hydrogen',
      driveConfigured: Boolean(data.driveConfigured),
      driveFolderName: data.driveFolderName || DEFAULT_DRIVE_FOLDER_NAME,
    };
  } catch {
    return {
      reachable: false,
      geminiConfigured: false,
      model: 'Deterministic Local Parser',
      driveConfigured: false,
      driveFolderName: DEFAULT_DRIVE_FOLDER_NAME,
    };
  }
}

export interface AnalyzeOptions {
  text: string;
  file?: AttachedFile | null;
  focusAction?: string;
  forceOffline?: boolean;
  ephemeralApiKey?: string;
}

export interface AnalyzeResponse {
  result: AbiAnalysisResult;
  notice?: string;
}

export async function analyzeStudyMaterial(options: AnalyzeOptions): Promise<AnalyzeResponse> {
  const { text, file, focusAction = 'full', forceOffline = false, ephemeralApiKey = '' } = options;

  if (forceOffline) {
    return {
      result: normalizeAnalysisResult(runDeterministicAnalysis(text, file)),
      notice: 'Using local study mode so we can keep right moving!',
    };
  }

  try {
    const res = await fetchJsonWithTimeout(
      '/api/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim() || file?.extractedText || '',
          attachment:
            file && file.base64 && (file.kind === 'image' || file.kind === 'pdf')
              ? { base64: file.base64, mimeType: file.mimeType, name: file.name }
              : null,
          focusAction,
          ephemeralApiKey: ephemeralApiKey.trim() || undefined,
        }),
      },
      14000
    );

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) throw new Error('Non-JSON analyze response');

    const data = await res.json();
    if (!data.useFallback && data.result) {
      return {
        result: normalizeAnalysisResult(data.result as AbiAnalysisResult),
        notice: `Awesome! Your study cards are ready with Gemini (${data.result.model}).`,
      };
    }

    return {
      result: normalizeAnalysisResult(runDeterministicAnalysis(text, file)),
      notice: 'Using local study mode so we can keep right moving!',
    };
  } catch {
    return {
      result: normalizeAnalysisResult(runDeterministicAnalysis(text, file)),
      notice: 'Using local study mode so we can keep right moving!',
    };
  }
}

export async function listDriveFolder(config: DriveConfig): Promise<{
  ok: boolean;
  mode: 'google-drive-api' | 'webhook' | 'local-mirror';
  files: DriveFileEntry[];
  notice?: string;
}> {
  try {
    const res = await fetch('/api/drive/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    const data = await res.json();
    const files: DriveFileEntry[] = Array.isArray(data.files)
      ? data.files.map((f: Record<string, string>) =>
          createDriveFileEntry({
            id: f.id,
            name: f.name || 'Untitled',
            mimeType: f.mimeType || 'application/octet-stream',
            modifiedTime: f.modifiedTime,
            webViewLink: f.webViewLink || null,
            mode: data.mode || 'local-mirror',
          })
        )
      : [];
    return {
      ok: Boolean(data.ok),
      mode: data.mode || 'local-mirror',
      files,
      notice: data.notice,
    };
  } catch {
    return {
      ok: true,
      mode: 'local-mirror',
      files: [],
      notice: `Local mirror ready for "${config.folderName}".`,
    };
  }
}

export async function uploadFileToDriveFolder(params: {
  fileName: string;
  mimeType: string;
  base64Data: string;
  confirmedByLearner: boolean;
  config: DriveConfig;
}): Promise<{
  ok: boolean;
  mode: 'google-drive-api' | 'webhook' | 'local-mirror';
  file?: DriveFileEntry;
  notice?: string;
}> {
  try {
    const res = await fetch('/api/drive/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: params.fileName,
        mimeType: params.mimeType,
        base64Data: params.base64Data,
        confirmedByLearner: params.confirmedByLearner,
        ...params.config,
      }),
    });
    const data = await res.json();
    const entry: DriveFileEntry = createDriveFileEntry({
      id: data.file?.id || `local-${Date.now()}`,
      name: data.file?.name || params.fileName,
      mimeType: data.file?.mimeType || params.mimeType,
      modifiedTime: data.file?.modifiedTime,
      webViewLink: data.file?.webViewLink || null,
      mode: data.mode || 'local-mirror',
    });
    return {
      ok: Boolean(data.ok),
      mode: data.mode || 'local-mirror',
      file: entry,
      notice: data.notice || data.error,
    };
  } catch {
    return {
      ok: true,
      mode: 'local-mirror',
      file: createDriveFileEntry({
        id: `local-${Date.now()}`,
        name: params.fileName,
        mimeType: params.mimeType,
        mode: 'local-mirror',
      }),
      notice: `Saved locally for "${params.config.folderName}".`,
    };
  }
}

export async function triggerConnectorWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch('/api/connector-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webhookUrl, payload }),
    });
    const data = await res.json();
    return {
      ok: Boolean(data.ok),
      message: data.ok ? 'Webhook sync succeeded.' : data.error || 'Webhook returned an error.',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to reach webhook.',
    };
  }
}
