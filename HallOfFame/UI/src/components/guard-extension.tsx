import type { ModuleRegistryExtend } from 'cs2/modding';
import { type ComponentType, forwardRef } from 'react';
import { ModErrorBoundary } from './mod-error-boundary';

/**
 * The props of a vanilla component the mod extends, which it passes through untouched.
 */
type VanillaProps = Record<string, unknown>;

/**
 * Guards the enhancer `moduleRegistry.extend` takes: what {@link extend} makes of a vanilla
 * component renders in a boundary which, on a crash, puts back the vanilla component with the same
 * props, as the game renders it without the mod.
 * The extension holds the wrapper's hooks, so that their crash falls inside the boundary too.
 * The ref the game passes goes to the extension and to that fallback: an extension of a vanilla
 * component that takes one, like `Panel` or `Button`, hands it on through `forwardRef`.
 */
export function guardExtension(
  extend: (Vanilla: ComponentType<VanillaProps>) => ComponentType<VanillaProps>,
  onCrash?: () => void
): ModuleRegistryExtend {
  return (Vanilla: ComponentType<VanillaProps>) => {
    const Extension = extend(Vanilla);

    const Guarded = forwardRef<unknown, VanillaProps>((props, ref) => (
      <ModErrorBoundary
        fallback={<Vanilla {...props} ref={ref} />}
        hasVanillaChildren={true}
        onCrash={onCrash}>
        <Extension {...props} ref={ref} />
      </ModErrorBoundary>
    ));

    // The registry swaps the export for whatever this returns, so the `forwardRef` object renders
    // as well as the function component `ModuleRegistryExtend` declares.
    return Guarded as unknown as ReturnType<ModuleRegistryExtend>;
  };
}
