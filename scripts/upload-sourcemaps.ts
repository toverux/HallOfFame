// Uploads the UI bundle the last build deployed, with its source map, to Sentry under the release
// the mod's error reports carry, `HallOfFame@<version>`, so Sentry shows UI stacks against the
// TypeScript sources.
// `mise publish` runs it once a publish succeeded, and `mise publish:sourcemaps` alone retries it.
//
// Needs SENTRY_AUTH_TOKEN, in the environment or mise.local.toml.

import mod from '../HallOfFame/UI/mod.json' with { type: 'json' };

const localModsPath = Bun.env.CSII_LOCALMODSPATH;

if (!localModsPath) {
  throw new Error(`CSII_LOCALMODSPATH is not set, ensure the CSII Modding Toolchain is installed.`);
}

if (!Bun.env.SENTRY_AUTH_TOKEN) {
  throw new Error(`SENTRY_AUTH_TOKEN is not set: export it, or set it in mise.local.toml.`);
}

// The csproj `Version` is the mod's single version source, the one its error reports carry.
const csprojPath = `HallOfFame/${mod.id}.csproj`;
const version = /<Version>(?<version>[^<]+)<\/Version>/u.exec(await Bun.file(csprojPath).text())
  ?.groups?.version;

if (!version) {
  throw new Error(`No <Version> found in ${csprojPath}.`);
}

// Named by path, as they sit in different folders and the bundle carries no `sourceMappingURL`: the
// URL prefix, the one the game serves UI modules under, completes each file's name into the URL its
// stack frames name.
const upload = Bun.spawn(
  [
    'sentry-cli',
    'sourcemaps',
    'upload',
    '--org=halloffame',
    '--project=mod',
    `--release=${mod.id}@${version}`,
    '--url-prefix=coui://ui-mods/',
    '--strict',
    '--wait',
    `${localModsPath}/${mod.id}/${mod.id}.mjs`,
    `HallOfFame/UI/sourcemaps/${mod.id}.mjs.map`
  ],
  { stdout: 'inherit', stderr: 'inherit' }
);

process.exitCode = await upload.exited;
