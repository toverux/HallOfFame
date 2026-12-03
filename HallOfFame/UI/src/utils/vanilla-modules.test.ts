import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { Glob } from 'bun';
import { iconsole } from '../iconsole';
import { getLoggedErrors } from '../testing/fixtures';
import { resetBindings } from '../testing/game-setup';
import { getClassesModule, listUnresolved } from './vanilla-modules';

const STUBS_DIRECTORY = `${import.meta.dir}/../vanilla-modules`;

// Marks the names the tests below leave unresolved on purpose, which the stub check leaves out.
const TEST_MARKER = 'hofTestMissing';

// A real module of the game's UI bundle.
const MENU_UI_MODULE = 'game-ui/menu/components/menu-ui.module.scss';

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

describe('the vanilla module stubs', () => {
  it(`each resolve in the game's UI bundle`, async () => {
    const stubs = await Array.fromAsync(new Glob('**/*.ts').scan(STUBS_DIRECTORY));

    // A stub resolves on its first import, which may come from another test file: the failures of
    // every import so far are what tells.
    await Promise.all(stubs.map(stub => import(`${STUBS_DIRECTORY}/${stub}`)));

    // On a failure, the game moved or renamed what the stub names since an update: find it in the
    // readable bundle, then update the stub and its uses (the hof-game-update skill).
    expect(listUnresolved().filter(key => !key.includes(TEST_MARKER))).toEqual([]);
  });
});

describe('getClassesModule', () => {
  it(`reports a module's missing classes as one error naming each`, () => {
    const classes = getClassesModule(MENU_UI_MODULE, [
      'menuUi',
      `${TEST_MARKER}A`,
      `${TEST_MARKER}B`
    ]);

    expect(classes[`${TEST_MARKER}A`]).toBe(`${TEST_MARKER}A_missing`);

    expect(getLoggedErrors()).toEqual([
      [
        false,
        expect.stringContaining(
          `Could not find classes "${TEST_MARKER}A", "${TEST_MARKER}B" in module "${MENU_UI_MODULE}".`
        )
      ]
    ]);

    expect(listUnresolved()).toContain(`${MENU_UI_MODULE}#${TEST_MARKER}A`);
    expect(listUnresolved()).toContain(`${MENU_UI_MODULE}#${TEST_MARKER}B`);
  });

  it(`reports a missing module once, not its classes`, () => {
    const module = `game-ui/${TEST_MARKER}/missing.module.scss`;

    getClassesModule(module, ['a', 'b']);

    expect(getLoggedErrors()).toEqual([
      [false, expect.stringContaining(`Could not find module "${module}".`)]
    ]);
  });
});
