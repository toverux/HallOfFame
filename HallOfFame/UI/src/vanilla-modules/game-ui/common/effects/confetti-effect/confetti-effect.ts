import type { FC } from 'react';
import { getModuleExport } from '../../../../../utils';

export interface ConfettiEffectProps {
  readonly className?: string;

  /**
   * Vanilla default: 90.
   */
  readonly particleCount?: number;

  /**
   * One color per particle, in turn. Vanilla default: eight festive colors.
   */
  readonly colors?: readonly string[];

  /**
   * Vanilla default: 100002.
   */
  readonly zIndex?: number;

  /**
   * Where the burst starts, in rem from the center of the portal container (the screen, outside
   * any portal provider).
   */
  readonly positionOffset?: { readonly x: number; readonly y: number };
}

/**
 * A single burst of confetti, rendered through the game's portal; it plays once on mount, for
 * about 2.6 seconds, and stays mounted but invisible afterward.
 */
export const ConfettiEffect = getModuleExport<FC<ConfettiEffectProps>>(
  'game-ui/common/effects/confetti-effect/confetti-effect.tsx',
  'ConfettiEffect',
  (value): value is FC<ConfettiEffectProps> => typeof value == 'function',
  () => null
);
