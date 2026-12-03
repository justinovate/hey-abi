import { handleConnectorWebhook } from '../server/abiHandlers.js';

export default async function handler(req, res) {
  return handleConnectorWebhook(req, res);
}
