import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { cleanup, render, screen } from '@testing-library/react';
import type { ModRegistrar, ModuleRegistryExtend } from 'cs2/modding';
import { createRef, forwardRef, type ReactElement } from 'react';
import { iconsole } from '../iconsole';
import { getLoggedErrors, makeError } from '../testing/fixtures';
import { resetBindings } from '../testing/game-setup';
import { captureExtension } from '../testing/registry';
import { guardExtension } from './guard-extension';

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

describe('guardExtension', () => {
  it(`puts back the vanilla component, with its props, in place of an extension that crashed`, () => {
    const error = makeError('mod');

    const register: ModRegistrar = moduleRegistry => {
      moduleRegistry.extend(
        'game-ui/some/vanilla.tsx',
        'Vanilla',
        guardExtension(() => () => {
          throw error;
        })
      );
    };

    const Extended = captureExtension(register, 'Vanilla')(Vanilla);

    render(<Extended label='vanilla' />);

    expect(screen.queryByText('vanilla')).not.toBeNull();
    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
  });

  it(`hands the ref a vanilla component is given to an extension that forwards it`, () => {
    const Extended = extendRefVanilla(RefVanilla =>
      forwardRef((props, ref) => <RefVanilla {...props} ref={ref} />)
    );

    const ref = createRef<HTMLDivElement>();

    render(<Extended ref={ref} />);

    expect(ref.current).not.toBeNull();
  });

  it(`hands the ref to the vanilla component it puts back after a crash`, () => {
    const Extended = extendRefVanilla(() => () => {
      throw makeError('mod');
    });

    const ref = createRef<HTMLDivElement>();

    render(<Extended ref={ref} />);

    expect(ref.current).not.toBeNull();
  });
});

function Vanilla({ label }: Readonly<{ label: string }>): ReactElement {
  return <div>{label}</div>;
}

// A vanilla component that takes a ref, as the game's `Panel` or `Button` do.
const RefVanilla = forwardRef<HTMLDivElement>((_props, ref) => <div ref={ref} />);

function extendRefVanilla(
  extend: Parameters<typeof guardExtension>[0]
): ReturnType<ModuleRegistryExtend> {
  const register: ModRegistrar = moduleRegistry => {
    moduleRegistry.extend('game-ui/some/vanilla.tsx', 'RefVanilla', guardExtension(extend));
  };

  return captureExtension(register, 'RefVanilla')(RefVanilla);
}
