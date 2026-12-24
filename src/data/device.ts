/** A random id kept on this device, so a server can count picks without an account. */
import { newToken } from './format';
import { storage } from './storage';

const DEVICE_KEY = 'mk.device.v1';
let deviceId: string | null = null;

export async function getDeviceId(): Promise<string> {
  if (deviceId) return deviceId;
  const saved = await storage.getItem(DEVICE_KEY);
  // Two calls can get here together on a cold start: the first one to finish decides.
  if (deviceId) return deviceId;
  deviceId = saved || newToken();
  if (!saved) await storage.setItem(DEVICE_KEY, deviceId);
  return deviceId;
}
