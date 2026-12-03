import type { ModuleRegistryExtend } from 'cs2/modding';
import type { ComponentType } from 'react';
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
 */
export function guardExtension(
  extend: (Vanilla: ComponentType<VanillaProps>) => ComponentType<VanillaProps>,
  onCrash?: () => void
): ModuleRegistryExtend {
  return Vanilla => {
    const Extension = extend(Vanilla);

    return props => (
      <ModErrorBoundary
        fallback={<Vanilla {...props} />}
        hasVanillaChildren={true}
        onCrash={onCrash}>
        <Extension {...props} />
      </ModErrorBoundary>
    );
  };
}
