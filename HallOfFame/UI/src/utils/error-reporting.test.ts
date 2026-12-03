import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { iconsole } from '../iconsole';
import { getLoggedErrors, makeError } from '../testing/fixtures';
import { resetBindings } from '../testing/game-setup';
import { installErrorListeners, logError } from './error-reporting';

// Silences the console line each report writes.
let consoleErrorSpy: ReturnType<typeof spyOn<typeof iconsole, 'error'>>;

beforeEach(() => {
  consoleErrorSpy = spyOn(iconsole, 'error').mockImplementation(() => {
    /* Intentional no-op: swallow the expected error logs. */
  });
});

afterEach(() => {
  consoleErrorSpy.mockRestore();
  resetBindings();
});

describe('logError', () => {
  it(`sends an error once, and drops a repeat with the same frames whatever its message`, () => {
    const error = makeError('mod', `Screenshot 1 failed.`);
    const repeat = new Error(`Screenshot 2 failed.`);

    repeat.stack = String(error.stack).replace(`Screenshot 1 failed.`, `Screenshot 2 failed.`);

    logError(error);
    logError(repeat);

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  it(`sends the same message twice from two call sites`, () => {
    const first = makeError('mod', `Same message.`);
    const second = makeError('mod', `Same message.`);

    logError(first);
    logError(second);

    expect(getLoggedErrors()).toEqual([
      [false, first.stack],
      [false, second.stack]
    ]);
  });

  it(`keys a value that is not an error by its string form`, () => {
    logError(`a thrown string`);
    logError(`another thrown string`);
    logError(`a thrown string`);

    expect(getLoggedErrors()).toEqual([
      [false, `a thrown string`],
      [false, `another thrown string`]
    ]);
  });
});

describe('the error listeners', () => {
  let removeListeners: () => void;

  beforeEach(() => {
    removeListeners = installErrorListeners();
  });

  afterEach(() => {
    removeListeners();
  });

  it(`report an uncaught error the mod raised, and leave the event to the others`, () => {
    const error = makeError('mod');

    const event = dispatchError({ error });

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(event.defaultPrevented).toBe(false);
  });

  it(`ignore an uncaught error the game or another mod raised`, () => {
    dispatchError({ error: makeError('vanilla'), filename: 'coui://ui-mods/HallOfFame.mjs' });

    expect(getLoggedErrors()).toEqual([]);
  });

  it(`go by the event's file name for an uncaught value with no stack`, () => {
    dispatchError({ error: `thrown by the mod`, filename: 'coui://ui-mods/HallOfFame.mjs' });
    dispatchError({ error: `thrown by the game`, filename: 'coui://GameUI/index.js' });

    expect(getLoggedErrors()).toEqual([[false, `thrown by the mod`]]);
  });

  it(`report an unhandled rejection the mod raised, and leave the event to the others`, () => {
    const error = makeError('mod');

    const event = dispatchRejection(error);

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(event.defaultPrevented).toBe(false);
  });

  it(`ignore a rejection the game raised, or one with no error to name a file`, () => {
    dispatchRejection(makeError('vanilla'));
    dispatchRejection(`coui://ui-mods/HallOfFame.mjs`);

    expect(getLoggedErrors()).toEqual([]);
  });

  it(`ignore an error raised while they report one`, () => {
    const reentrant = makeError('mod');

    consoleErrorSpy.mockImplementationOnce(() => {
      dispatchError({ error: reentrant });
    });

    const error = makeError('mod');

    dispatchError({ error });

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
  });
});

function dispatchError(init: Readonly<{ error: unknown; filename?: string }>): ErrorEvent {
  const event = new ErrorEvent('error', { cancelable: true, filename: '', ...init });

  globalThis.dispatchEvent(event);

  return event;
}

function dispatchRejection(reason: unknown): Event {
  // No `PromiseRejectionEvent` constructor here: the listener reads `reason` alone.
  const event = Object.assign(new Event('unhandledrejection', { cancelable: true }), { reason });

  globalThis.dispatchEvent(event);

  return event;
}
