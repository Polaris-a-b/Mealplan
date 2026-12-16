import { router } from 'expo-router';

/**
 * Leave a first-run or settings flow for the Decide tab, without leaving the welcome screens
 * underneath it in the stack (so Back does not land on them again).
 */
export function goHome(): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
