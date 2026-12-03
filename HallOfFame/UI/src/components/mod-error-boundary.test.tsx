import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { iconsole } from '../iconsole';
import { getLoggedErrors, makeError, noop } from '../testing/fixtures';
import { resetBindings } from '../testing/game-setup';
import { ModErrorBoundary } from './mod-error-boundary';

// Silences React's console line for each caught error, and the report's own.
let consoleErrorSpy: ReturnType<typeof spyOn<typeof iconsole, 'error'>>;

beforeEach(() => {
  consoleErrorSpy = spyOn(iconsole, 'error').mockImplementation(() => {
    /* Intentional no-op: swallow the expected error logs. */
  });
});

afterEach(() => {
  cleanup();
  consoleErrorSpy.mockRestore();
  resetBindings();
});

describe('ModErrorBoundary', () => {
  it(`renders nothing in place of a child the mod crashed, and reports it`, () => {
    const error = makeError('mod');
    const onCrash = mock(noop);

    const { container } = render(
      <ModErrorBoundary onCrash={onCrash}>
        <Throw error={error} />
      </ModErrorBoundary>
    );

    expect(container.innerHTML).toBe('');
    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(onCrash).toHaveBeenCalledTimes(1);
  });

  it(`reports a crash with no frame of the bundle, its children being the mod's alone`, () => {
    const error = makeError('vanilla');

    render(
      <ModErrorBoundary>
        <Throw error={error} />
      </ModErrorBoundary>
    );

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
  });

  it(`renders its fallback in place of the crashed child`, () => {
    render(
      <ModErrorBoundary fallback={<div data-testid='vanilla' />}>
        <Throw error={makeError('mod')} />
      </ModErrorBoundary>
    );

    expect(screen.queryByTestId('vanilla')).not.toBeNull();
  });

  it(`renders its fallback for a crash of the game's own components under it, unreported`, () => {
    const onCrash = mock(noop);

    render(
      <ModErrorBoundary
        fallback={<div data-testid='vanilla' />}
        hasVanillaChildren={true}
        onCrash={onCrash}>
        <Throw error={makeError('vanilla')} />
      </ModErrorBoundary>
    );

    expect(screen.queryByTestId('vanilla')).not.toBeNull();
    expect(getLoggedErrors()).toEqual([]);
    expect(onCrash).toHaveBeenCalledTimes(1);
  });
});

function Throw({ error }: Readonly<{ error: Error }>): ReactElement {
  throw error;
}
