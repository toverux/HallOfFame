// oxlint-disable no-console -- the fixture answers its test on stdout.

// Imports a built bundle with React throwing on access, as `build.test.ts` needs, and prints what
// the bundle triggered, then whether its `register` is callable, as JSON on stdout.
// A process of its own, outside the test harness, whose game bundle pins `window.React` for good.
//
// Usage: bun load-bundle-fixture.ts <bundle path>

const [bundlePath] = process.argv.slice(2);

if (!bundlePath) {
  throw new Error(`Usage: bun load-bundle-fixture.ts <bundle path>`);
}

const triggers: Array<readonly unknown[]> = [];

Object.assign(globalThis, {
  'window': globalThis,
  'cs2/api': {
    trigger: (...args: readonly unknown[]): void => {
      triggers.push(args);
    }
  }
});

// Every module of the app graph reads React on load, through the build's window external for it.
Object.defineProperty(globalThis, 'React', {
  get(): never {
    throw new Error(`React is unavailable.`);
  }
});

const bundle = (await import(bundlePath)) as { readonly default: unknown };

let isRegisterCallable = false;

if (typeof bundle.default == 'function') {
  (bundle.default as () => void)();

  isRegisterCallable = true;
}

console.log(JSON.stringify({ triggers, isRegisterCallable }));
