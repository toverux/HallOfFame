// oxlint-disable import/no-nodejs-modules -- the test drives the build script on Bun.

// Runs the build script as a process, as `mise build:ui` does, into a temporary deploy folder, and
// checks the bundle it writes there.

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { SourceMap, type SourceMapPayload } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import mod from './mod.json' with { type: 'json' };

// A build takes a few seconds, past the default test timeout.
const BUILD_TIMEOUT_MS = 60_000;

// The text of a string literal the bundle and its source each hold once, and that source.
const MARKER = 'coui://ui-mods/HallOfFame.mjs';

const MARKER_SOURCE = 'HallOfFame/UI/src/utils/error-reporting.ts';

let buildPath: string;

let deployPath: string;

let sourceMapsPath: string;

beforeAll(async () => {
  buildPath = await mkdtemp(path.join(tmpdir(), 'hof-build-test-'));
  deployPath = path.join(buildPath, 'mods', mod.id);
  sourceMapsPath = path.join(buildPath, 'sourcemaps');

  const build = Bun.spawn(['bun', path.join(import.meta.dir, 'build.ts')], {
    env: {
      ...process.env,
      CSII_LOCALMODSPATH: path.join(buildPath, 'mods'),
      HOF_SOURCEMAPS_PATH: sourceMapsPath
    },
    stdout: 'pipe',
    stderr: 'pipe'
  });

  if ((await build.exited) != 0) {
    throw new Error(`The build failed:\n${await new Response(build.stderr).text()}`);
  }
}, BUILD_TIMEOUT_MS);

afterAll(async () => {
  await rm(buildPath, { recursive: true, force: true });
});

describe('the UI build', () => {
  it(`deploys the bundle as a single module`, async () => {
    const files = await readdir(deployPath);
    const modules = files.filter(file => file.endsWith('.mjs'));

    expect(modules).toEqual([`${mod.id}.mjs`]);
  });

  it(`writes the source map outside the deploy folder, which the bundle does not reference`, async () => {
    const deployed = await readdir(deployPath, { recursive: true });
    const bundle = await Bun.file(path.join(deployPath, `${mod.id}.mjs`)).text();

    expect(deployed.filter(file => file.endsWith('.map'))).toEqual([]);
    expect(bundle).not.toContain('sourceMappingURL');
    expect(await readdir(sourceMapsPath)).toEqual([`${mod.id}.mjs.map`]);
  });

  it(`keeps the source's function names, which the source map cannot restore`, async () => {
    const bundle = await Bun.file(path.join(deployPath, `${mod.id}.mjs`)).text();

    expect(bundle).toContain('function logError(');
  });

  it(`maps a position in the bundle back to its source line, under the banner`, async () => {
    const bundle = await Bun.file(path.join(deployPath, `${mod.id}.mjs`)).text();
    const source = await Bun.file(path.join(import.meta.dir, '../..', MARKER_SOURCE)).text();

    const payload = (await Bun.file(
      path.join(sourceMapsPath, `${mod.id}.mjs.map`)
    ).json()) as SourceMapPayload;

    const bundled = position(bundle, MARKER);
    const original = position(source, MARKER);

    // Below the banner's lines, so the test fails should the mappings stop accounting for them.
    expect(bundled.line).toBeGreaterThan(0);

    expect(new SourceMap(payload).findEntry(bundled.line, bundled.column)).toMatchObject({
      originalSource: MARKER_SOURCE,
      originalLine: original.line
    });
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

/**
 * The zero-based line and column of the only occurrence of {@link text} in {@link code}.
 */
function position(code: string, text: string): { readonly line: number; readonly column: number } {
  const index = code.indexOf(text);

  expect(index, `${text} not found`).toBeGreaterThanOrEqual(0);
  expect(code.indexOf(text, index + 1), `${text} found twice`).toBe(-1);

  const lines = code.slice(0, index).split('\n');

  return { line: lines.length - 1, column: lines.at(-1)?.length ?? 0 };
}
