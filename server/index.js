import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_DRIVE_FOLDER,
  DEFAULT_MODEL,
  handleAnalyze,
  handleConnectorWebhook,
  handleDriveList,
  handleDriveUpload,
  handleHealth,
  isConfiguredSecret,
} from './abiHandlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env.local') });
dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', handleHealth);
app.post('/api/analyze', handleAnalyze);
app.post('/api/drive/list', handleDriveList);
app.post('/api/drive/upload', handleDriveUpload);
app.post('/api/connector-webhook', handleConnectorWebhook);

const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  const hasKey = isConfiguredSecret(process.env.GEMINI_API_KEY);
  console.log(`[Hey, ABI!] Server running on http://localhost:${PORT}`);
  console.log(
    `[Hey, ABI!] Engine: ${hasKey ? `Gemini API (${DEFAULT_MODEL})` : 'Deterministic Local Fallback'}`
  );
  console.log(`[Hey, ABI!] Target Drive Folder: ${DEFAULT_DRIVE_FOLDER}`);
});
