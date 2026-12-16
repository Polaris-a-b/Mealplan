/**
 * Device storage that never throws. On the web AsyncStorage is localStorage, which can be
 * missing or refuse access (private browsing, a sandboxed frame). Every read and write goes
 * through here: when the real storage fails, values are kept in memory for this session, so
 * the app still works and simply forgets on the next launch.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const memory = new Map<string, string>();

export const storage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    memory.set(key, value);
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // Kept in memory only.
    }
  },

  async removeItem(key: string): Promise<void> {
    memory.delete(key);
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Nothing stored there to remove.
    }
  },
};
