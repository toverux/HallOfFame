import type { ModRegistrar, ModuleRegistry, ModuleRegistryExtend } from 'cs2/modding';

/**
 * Runs a registrar against a fake registry and returns the enhancer it extends the named vanilla
 * export with.
 */
export function captureExtension(register: ModRegistrar, exportName: string): ModuleRegistryExtend {
  const extensions = new Map<string, ModuleRegistryExtend>();

  const fakeRegistry = {
    extend(_modulePath: string, name: string, extendCb?: ModuleRegistryExtend): void {
      if (extendCb) {
        extensions.set(name, extendCb);
      }
    }
  };

  // A partial fake: it holds `extend` alone, all a registrar under test may call.
  register(fakeRegistry as unknown as ModuleRegistry);

  const enhancer = extensions.get(exportName);

  if (!enhancer) {
    throw new Error(`No extension registered for "${exportName}".`);
  }

  return enhancer;
}
