import { AttachedFile } from '../types/abi';

export const ACCEPTED_UPLOAD_TYPES =
  '.pdf,.ppt,.pptx,.doc,.docx,.txt,.md,.csv,image/png,image/jpeg,image/webp';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/** Browser-native ZIP central-directory reader for .docx and .pptx XML entries */
async function extractZipXmlEntries(
  buffer: ArrayBuffer,
  matcher: (entryName: string) => boolean
): Promise<Array<{ name: string; xml: string }>> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8');
  const results: Array<{ name: string; xml: string }> = [];

  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i -= 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return results;

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cursor = cdOffset;

  for (let idx = 0; idx < cdEntries; idx += 1) {
    if (cursor + 46 > bytes.length) break;
    if (view.getUint32(cursor, true) !== 0x02014b50) break;

    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const fileName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));

    cursor += 46 + nameLen + extraLen + commentLen;

    if (!matcher(fileName)) continue;

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawData = bytes.subarray(dataStart, dataStart + compressedSize);

    let xmlText = '';
    if (method === 0) {
      xmlText = decoder.decode(rawData);
    } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([rawData]).stream().pipeThrough(ds);
      xmlText = await new Response(stream).text();
    }

    if (xmlText) {
      results.push({ name: fileName, xml: xmlText });
    }
  }
  return results;
}

function stripXmlEntities(xml: string): string {
  return xml
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  const entries = await extractZipXmlEntries(buffer, (name) => name === 'word/document.xml');
  if (entries.length === 0) return '';
  return stripXmlEntities(entries[0].xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab[^>]*\/>/g, ' '));
}

async function extractPptxText(buffer: ArrayBuffer): Promise<string> {
  const entries = await extractZipXmlEntries(buffer, (name) =>
    /^ppt\/slides\/slide\d+\.xml$/i.test(name)
  );
  if (entries.length === 0) return '';
  entries.sort((a, b) => {
    const na = parseInt(a.name.match(/(\d+)/)?.[1] || '0', 10);
    const nb = parseInt(b.name.match(/(\d+)/)?.[1] || '0', 10);
    return na - nb;
  });

  return entries
    .map((entry, idx) => {
      const text = stripXmlEntities(entry.xml.replace(/<\/a:p>/g, '. '));
      return text ? `Slide ${idx + 1}: ${text}` : '';
    })
    .filter(Boolean)
    .join('\n\n');
}

function extractBasicPdfText(buffer: ArrayBuffer): string {
  try {
    const raw = new TextDecoder('latin1').decode(new Uint8Array(buffer));
    const matches = raw.match(/\(([^()\\]{4,180})\)\s*Tj/g) || [];
    const lines = matches
      .map((m) =>
        m
          .replace(/\)\s*Tj$/, '')
          .replace(/^\(/, '')
          .replace(/\\([()\\])/g, '$1')
          .trim()
      )
      .filter((s) => /[a-zA-Z]{2,}/.test(s));
    const joined = lines.join(' ').replace(/\s+/g, ' ').trim();
    return joined.length >= 20 ? joined : '';
  } catch {
    return '';
  }
}

function formatCsvReadable(rawCsv: string): string {
  const lines = rawCsv
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) return rawCsv.trim();
  const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim());
  const rows = lines.slice(1, 35).map((line) => {
    const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    return cols
      .map((val, idx) => (headers[idx] ? `${headers[idx]}: ${val}` : val))
      .filter(Boolean)
      .join(' — ');
  });
  return rows.join('.\n') + '.';
}

export async function processUploadedFile(file: File): Promise<AttachedFile> {
  const name = file.name;
  const lower = name.toLowerCase();
  const sizeKb = Math.max(1, Math.round(file.size / 1024));

  // Images
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lower)) {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(file);
    });
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
    return {
      name,
      mimeType: file.type || 'image/png',
      kind: 'image',
      dataUrl,
      base64,
      sizeKb,
    };
  }

  // Plain text / Markdown / CSV
  if (/\.(txt|md|markdown|csv)$/i.test(lower) || file.type.startsWith('text/')) {
    const rawText = await file.text();
    const extractedText = lower.endsWith('.csv') ? formatCsvReadable(rawText) : rawText.trim();
    const base64 = arrayBufferToBase64(await file.arrayBuffer());
    return {
      name,
      mimeType: file.type || 'text/plain',
      kind: 'text',
      base64,
      extractedText,
      sizeKb,
    };
  }

  // PowerPoint (.pptx / .ppt)
  if (/\.(pptx|ppt)$/i.test(lower)) {
    const buf = await file.arrayBuffer();
    const extractedText = lower.endsWith('.pptx') ? await extractPptxText(buf) : '';
    return {
      name,
      mimeType:
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      kind: 'pptx',
      base64: arrayBufferToBase64(buf),
      extractedText,
      sizeKb,
    };
  }

  // Word Document (.docx / .doc)
  if (/\.(docx|doc)$/i.test(lower)) {
    const buf = await file.arrayBuffer();
    const extractedText = lower.endsWith('.docx') ? await extractDocxText(buf) : '';
    return {
      name,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      kind: 'docx',
      base64: arrayBufferToBase64(buf),
      extractedText,
      sizeKb,
    };
  }

  // PDF
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    const buf = await file.arrayBuffer();
    return {
      name,
      mimeType: 'application/pdf',
      kind: 'pdf',
      base64: arrayBufferToBase64(buf),
      extractedText: extractBasicPdfText(buf),
      sizeKb,
    };
  }

  const fallbackText = await file.text().catch(() => '');
  return {
    name,
    mimeType: file.type || 'application/octet-stream',
    kind: 'text',
    extractedText: fallbackText.trim(),
    sizeKb,
  };
}
