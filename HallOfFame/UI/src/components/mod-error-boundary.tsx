import { Component, type ReactNode } from 'react';
import { isModError, logError } from '../utils/error-reporting';

interface Props {
  readonly children: ReactNode;

  /**
   * What renders in place of {@link children} once they crashed: nothing by default, the vanilla
   * component for a wrapper extending one.
   */
  readonly fallback?: ReactNode;

  /**
   * Whether the game's own components render under {@link children}, as a wrapper extending one
   * renders them: a crash there is reported only when its stack names the mod's bundle, as the game
   * crashes on its own too. Without them, every crash is the mod's, its stack naming the bundle or
   * not: a throw the mod causes in the game's code or in React carries no frame of the bundle.
   */
  readonly hasVanillaChildren?: boolean;

  /**
   * Called on any crash it catches, as its fallback has then replaced what the mod rendered.
   */
  readonly onCrash?: (() => void) | undefined;
}

interface State {
  readonly hasCrashed: boolean;
}

/**
 * Catches a render crash of what the mod injects into the game's UI, which would otherwise unmount
 * the whole game UI: the game has no error boundary of its own.
 * It reports a crash the mod raised and renders its fallback for any crash, staying on it while
 * mounted; a remount starts afresh.
 * A class, as React offers error boundaries to class components only.
 */
export class ModErrorBoundary extends Component<Props, State> {
  public constructor(props: Props) {
    super(props);

    this.state = { hasCrashed: false };
  }

  public static getDerivedStateFromError(): State {
    return { hasCrashed: true };
  }

  public override componentDidCatch(error: unknown): void {
    if (!this.props.hasVanillaChildren || isModError(error)) {
      logError(error);
    }

    this.props.onCrash?.();
  }

  public override render(): ReactNode {
    return this.state.hasCrashed ? (this.props.fallback ?? null) : this.props.children;
  }
}
