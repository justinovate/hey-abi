import { handleHealth } from '../server/abiHandlers.js';

export default function handler(req, res) {
  return handleHealth(req, res);
}
