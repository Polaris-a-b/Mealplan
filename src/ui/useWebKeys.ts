import { useEffect } from 'react';
import { Platform } from 'react-native';

const CHOICES = '[role=radio],[role=switch],[role=tab]';

/**
 * Web only. React Native Web presses radios, switches and tabs with Enter but not with Space, and
 * gives radios no arrow keys. This adds both, once, for the whole app.
 */
export function useWebKeys() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>(CHOICES) : null;
      if (!el || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === ' ') {
        e.preventDefault();
        el.click();
        return;
      }
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      const group = step && el.getAttribute('role') === 'radio' ? el.closest('[role=radiogroup]') : null;
      if (!group) return;
      const all = Array.from(group.querySelectorAll<HTMLElement>('[role=radio]'));
      const next = all[(all.indexOf(el) + step + all.length) % all.length];
      e.preventDefault();
      next?.focus();
      next?.click();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
