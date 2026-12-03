// The bundle's entry, which loads the app inside a guard.
// The game's mod loader swallows a module that throws while it evaluates, and the mod's whole UI
// vanishes without a trace: a throw at module scope anywhere in the app is reported here instead.
// So this module imports the error reporting alone statically, and the app through a synchronous
// `require`, which the bundler lowers to a lazy init evaluated inside the `try`, in the same file.
import type { ModRegistrar } from 'cs2/modding';
import type * as app from './app';
import { installErrorListeners, logError } from './utils/error-reporting';

installErrorListeners();

const register = loadApp();

// noinspection JSUnusedGlobalSymbols
export const hasCSS = true;

// oxlint-disable-next-line import/no-default-export - the game mod loader requires a default export
export default register;

/**
 * Loads the app and returns its registrar, or, should the app throw while it loads, reports it as
 * fatal, the mod's whole UI being gone, and returns a registrar that does nothing.
 */
function loadApp(): ModRegistrar {
  try {
    // oxlint-disable-next-line typescript/no-require-imports, typescript/no-var-requires, node/global-require, unicorn/prefer-module - a static import would evaluate the app outside the guard.
    return (require('./app') as typeof app).register;
  } catch (error) {
    logError(error, true);

    return () => {
      // Nothing of the app loaded to register.
    };
  }
}
