// The UI's error reporting. The entry imports it statically, ahead of the load guard, so it imports
// nothing of the app but the common bindings module and the console wrapper: anything else would
// evaluate outside the guard.
import { iconsole } from '../iconsole';
import { logJavaScriptError } from './bindings/common';

/**
 * The URL the game loads the mod's bundle from, which every stack frame of the mod's code names.
 */
const BUNDLE_URL = 'coui://ui-mods/HallOfFame.mjs';

/**
 * The keys of the errors {@link logError} sent since the UI loaded, see {@link dedupeKey}.
 * Uncapped: distinct frames are bounded by the code's throw sites, and C# caps reports per session.
 */
const loggedKeys = new Set<string>();

/**
 * Whether a listener is reporting an error, so that an error raised while it does is not caught and
 * reported again.
 */
let isReporting = false;

/**
 * Shows an error dialog, logs the error in the mod's C# logs instead of just in UI logs, and
 * reports it while the player allows usage statistics.
 * A repeat of an error already logged since the UI loaded, by its frames, is dropped whole, console
 * line included, so an error thrown on every frame shows one dialog and writes one log line.
 */
export function logError(error: unknown, fatal = false): void {
  const key = dedupeKey(error);

  if (loggedKeys.has(key)) {
    return;
  }

  loggedKeys.add(key);

  iconsole.error(error);

  logJavaScriptError(fatal, error instanceof Error ? error.stack : String(error));
}

/**
 * Whether {@link error} was raised by the mod's bundle, its stack naming it.
 */
export function isModError(error: unknown): boolean {
  return error instanceof Error && error.stack?.includes(BUNDLE_URL) == true;
}

/**
 * Reports the uncaught errors and unhandled rejections the mod's bundle raises, through
 * {@link logError}. The events go on to the game and other mods untouched.
 * Returns a disposer that removes the listeners.
 */
export function installErrorListeners(): () => void {
  const onError = (event: ErrorEvent): void => {
    // An error with no stack, a thrown string for one, names no file: the event's does.
    const isMod =
      event.error instanceof Error && event.error.stack
        ? isModError(event.error)
        : event.filename.includes(BUNDLE_URL);

    if (isMod) {
      reportFromListener(event.error ?? event.message);
    }
  };

  // A reason that is not an `Error` with a stack names no file to filter on.
  const onRejection = (event: PromiseRejectionEvent): void => {
    if (isModError(event.reason)) {
      reportFromListener(event.reason);
    }
  };

  globalThis.addEventListener('error', onError);
  globalThis.addEventListener('unhandledrejection', onRejection);

  return () => {
    globalThis.removeEventListener('error', onError);
    globalThis.removeEventListener('unhandledrejection', onRejection);
  };
}

function reportFromListener(error: unknown): void {
  if (isReporting) {
    return;
  }

  isReporting = true;

  try {
    logError(error);
  } finally {
    isReporting = false;
  }
}

/**
 * The stack's frames, its `at` lines, leaving out the type and message it opens with, which can
 * vary per throw and span lines; the value's string form for a non-`Error` or an error with no
 * frames.
 */
function dedupeKey(error: unknown): string {
  const frames =
    error instanceof Error
      ? (error.stack?.split('\n').filter(line => /^\s*at\s/u.test(line)) ?? [])
      : [];

  return frames.length > 0 ? frames.join('\n') : String(error);
}
