import { handleDriveUpload } from '../../server/abiHandlers.js';

export default async function handler(req, res) {
  return handleDriveUpload(req, res);
}
