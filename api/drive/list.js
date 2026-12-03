import { handleDriveList } from '../../server/abiHandlers.js';

export default async function handler(req, res) {
  return handleDriveList(req, res);
}
