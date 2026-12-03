import { handleAnalyze } from '../server/abiHandlers.js';

export default async function handler(req, res) {
  return handleAnalyze(req, res);
}
