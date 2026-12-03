// oxlint-disable import/no-nodejs-modules -- the test drives the build script on Bun.

// Runs the build script as a process, as `mise build:ui` does, into a temporary deploy folder, and
// checks the bundle it writes there.

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import mod from './mod.json' with { type: 'json' };

// A build takes a few seconds, past the default test timeout.
const BUILD_TIMEOUT_MS = 60_000;

let localModsPath: string;

let deployPath: string;

beforeAll(async () => {
  localModsPath = await mkdtemp(path.join(tmpdir(), 'hof-build-test-'));
  deployPath = path.join(localModsPath, mod.id);

  const build = Bun.spawn(['bun', path.join(import.meta.dir, 'build.ts')], {
    env: { ...process.env, CSII_LOCALMODSPATH: localModsPath },
    stdout: 'pipe',
    stderr: 'pipe'
  });

  if ((await build.exited) != 0) {
    throw new Error(`The build failed:\n${await new Response(build.stderr).text()}`);
  }
}, BUILD_TIMEOUT_MS);

afterAll(async () => {
  await rm(localModsPath, { recursive: true, force: true });
});

describe('the UI build', () => {
  it(`deploys the bundle as a single module`, async () => {
    const files = await readdir(deployPath);
    const modules = files.filter(file => file.endsWith('.mjs'));

    expect(modules).toEqual([`${mod.id}.mjs`]);
  });

  it(`reports a module-scope throw while the bundle loads as fatal, and still exports a register`, async () => {
    // Should the import reject, a module-scope throw escapes the guard: a static import in the
    // entry pulled part of the app graph out of it, or the bundler lowers its `require` differently
    // and no longer evaluates the app inside the `try`.
    const load = Bun.spawn(
      [
        'bun',
        path.join(import.meta.dir, 'load-bundle-fixture.ts'),
        path.join(deployPath, `${mod.id}.mjs`)
      ],
      { stdout: 'pipe', stderr: 'pipe' }
    );

    const [exitCode, stdout, stderr] = await Promise.all([
      load.exited,
      new Response(load.stdout).text(),
      new Response(load.stderr).text()
    ]);

    expect(exitCode, stderr).toBe(0);

    expect(JSON.parse(stdout)).toEqual({
      triggers: [
        [
          'hallOfFame.common',
          'logJavaScriptError',
          true,
          expect.stringContaining('React is unavailable.')
        ]
      ],
      isRegisterCallable: true
    });
  });
});
