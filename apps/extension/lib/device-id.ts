import { storage } from '#imports';
import { STORAGE_DEVICE_ID } from './config';

/** Anonymous per-install identifier used for backend rate limiting. */
export async function getDeviceId(): Promise<string> {
  const existing = await storage.getItem<string>(STORAGE_DEVICE_ID);
  if (existing) return existing;

  const id = crypto.randomUUID();
  await storage.setItem(STORAGE_DEVICE_ID, id);
  return id;
}
