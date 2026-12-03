import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { iconsole } from '../iconsole';
import { getLoggedErrors, makeError, makeScreenshot } from '../testing/fixtures';
import { resetBindings, setBinding } from '../testing/game-setup';
import { captureExtension } from '../testing/registry';
import { getClassesModule } from '../utils';
import * as bindings from '../utils/bindings';
import { register } from './index';

const SLIDESHOW = 'hallOfFame.slideshow';
const DASHBOARD = 'hallOfFame.dashboard';

const MenuUIBackdrops = captureExtension(register, 'MenuUIBackdrops')(VanillaBackdrops);
const MenuUI = captureExtension(register, 'MenuUI')(VanillaMenu);
const MasterScreen = captureExtension(register, 'MasterScreen')(VanillaMasterScreen);

// The vanilla classes the master screen's portal finds its anchor by.
const menuUiClasses = getClassesModule('game-ui/menu/components/menu-ui.module.scss', ['menuUi']);

const mainMenuScreenClasses = getClassesModule(
  'game-ui/menu/components/main-menu-screen/main-menu-screen.module.scss',
  ['column']
);

// Silences React's console line for each caught error, and the report's own.
let consoleErrorSpy: ReturnType<typeof spyOn<typeof iconsole, 'error'>>;

beforeEach(() => {
  consoleErrorSpy = spyOn(iconsole, 'error').mockImplementation(() => {
    /* Intentional no-op: swallow the expected error logs. */
  });

  setBinding(SLIDESHOW, 'enableMainMenuSlideshow', true);
  // Open, so the dashboard renders something to find.
  setBinding(DASHBOARD, 'state', { status: 'loading' });
});

afterEach(() => {
  cleanup();
  consoleErrorSpy.mockRestore();
  resetBindings();
  bindings.resetSlideshowCrash();
});

describe('a crash in the main menu', () => {
  it(`of the slideshow turns the menu back to vanilla for the session, the dashboard kept`, () => {
    const error = makeError('mod');

    setBinding(SLIDESHOW, 'screenshot', crashingScreenshot(error));

    render(
      <>
        <MenuUIBackdrops />
        <MenuUI />
      </>
    );

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(screen.queryByTestId('vanilla-backdrops')).not.toBeNull();
    expect(screen.queryByTestId('vanilla-menu')).not.toBeNull();
    expect(isDashboardRendered()).toBe(true);

    // The session: a remount of the menu stays vanilla, the splashscreen gone.
    cleanup();
    setBinding(SLIDESHOW, 'screenshot', makeScreenshot());

    const { container: remounted } = render(<MenuUI />);

    expect(splashscreenDivs(remounted)).toHaveLength(0);
  });

  it(`of the slideshow with no frame of the bundle turns the menu back to vanilla too`, () => {
    // A throw the mod caused in the game's code or in React, as rendering an undefined import does.
    const error = makeError('vanilla');

    setBinding(SLIDESHOW, 'screenshot', crashingScreenshot(error));

    render(
      <>
        <MenuUIBackdrops />
        <MenuUI />
      </>
    );

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(screen.queryByTestId('vanilla-backdrops')).not.toBeNull();
  });

  it(`of the dashboard removes the dashboard alone`, () => {
    const error = makeError('mod');

    setBinding(DASHBOARD, 'state', crashingDashboardState(error));

    const { container } = render(
      <>
        <MenuUIBackdrops />
        <MenuUI />
      </>
    );

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(isDashboardRendered()).toBe(false);
    expect(screen.queryByTestId('vanilla-menu')).not.toBeNull();
    // The slideshow stays on: no vanilla backdrops, the splashscreen still there.
    expect(screen.queryByTestId('vanilla-backdrops')).toBeNull();
    expect(splashscreenDivs(container)).toHaveLength(1);
  });

  it(`of the game's own menu reaches the game, the slideshow left on`, () => {
    const CrashingMenuUI = captureExtension(register, 'MenuUI')(CrashingVanillaMenu);

    // The vanilla fallback crashes in turn, and the error reaches the root as without the mod.
    expect(() => render(<CrashingMenuUI />)).toThrow();

    cleanup();

    render(<MenuUIBackdrops />);

    expect(getLoggedErrors()).toEqual([]);
    expect(screen.queryByTestId('vanilla-backdrops')).toBeNull();
  });

  it(`of the master screen's slideshow controls turns the menu back to vanilla`, () => {
    // The control: the portal fits the column it mounts the controls in.
    const { unmount } = render(<MasterScreen />);

    expect(menuColumn().style.justifyContent).toBe('flex-end');

    unmount();

    const error = makeError('mod');

    setBinding(SLIDESHOW, 'screenshot', crashingScreenshot(error));

    render(
      <>
        <MenuUIBackdrops />
        <MasterScreen />
      </>
    );

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(screen.queryByTestId('vanilla-backdrops')).not.toBeNull();
    // The vanilla master screen remounted, its column untouched.
    expect(menuColumn().style.justifyContent).toBe('');
  });

  it(`of the slideshow controls with no frame of the bundle is reported too`, () => {
    // The master screen's own guard reports only a crash naming the bundle, the game's own
    // components rendering under it: the controls, the mod's alone, have a boundary of their own.
    const error = makeError('vanilla');

    setBinding(SLIDESHOW, 'screenshot', crashingScreenshot(error));

    render(
      <>
        <MenuUIBackdrops />
        <MasterScreen />
      </>
    );

    expect(getLoggedErrors()).toEqual([[false, error.stack]]);
    expect(screen.queryByTestId('vanilla-backdrops')).not.toBeNull();
    expect(menuColumn().style.justifyContent).toBe('');
  });
});

/**
 * A screenshot whose image URL throws {@link error} as the slideshow's UI reads it.
 */
function crashingScreenshot(error: Error): object {
  return {
    ...makeScreenshot(),
    get imageUrlFHD(): never {
      throw error;
    }
  };
}

/**
 * A dashboard state whose status throws {@link error} as the dashboard reads it.
 */
function crashingDashboardState(error: Error): object {
  return {
    get status(): never {
      throw error;
    }
  };
}

function isDashboardRendered(): boolean {
  return document.querySelector('[data-dashboard-state]') != null;
}

/**
 * The splashscreen's divs: the only divs of the menu with no test id, as the dashboard's modal
 * renders out of the container.
 */
function splashscreenDivs(container: HTMLElement): readonly Element[] {
  return [...container.querySelectorAll('div:not([data-testid])')];
}

function menuColumn(): HTMLElement {
  const column = document.querySelector<HTMLElement>(`.${mainMenuScreenClasses.column}`);

  if (!column) {
    throw new Error(`The vanilla master screen rendered no column.`);
  }

  return column;
}

function VanillaBackdrops(): ReactElement {
  return <div data-testid='vanilla-backdrops' />;
}

function VanillaMenu(): ReactElement {
  return <div data-testid='vanilla-menu' />;
}

function CrashingVanillaMenu(): ReactElement {
  throw makeError('vanilla');
}

/**
 * The vanilla master screen, with the anchors its portal finds.
 */
function VanillaMasterScreen(): ReactElement {
  return (
    <div className={menuUiClasses.menuUi} data-testid='vanilla-master-screen'>
      <div className={mainMenuScreenClasses.column} />
    </div>
  );
}
