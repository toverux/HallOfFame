import { trigger, useValue } from 'cs2/api';
import type { LocalizedString } from 'cs2/l10n';
import type { Dispatch, SetStateAction } from 'react';
import type { Mod, PhotoModeProperty, Screenshot } from '../../common';
import { createSingletonHook } from '../singleton-hook';
import { type ModSettings, useModSettings } from './common';
import { bindInputAction } from './input-action';
import { lazyBindValue } from './lazy-value-binding';

const GROUP = 'hallOfFame.slideshow';

interface ReadonlyMenuState {
  readonly isSlideshowEnabled: boolean;

  /**
   * Current image to display, depending on quality setting, {@link screenshot.imageUrlFHD} or
   * {@link screenshot.imageUrl4K}.
   */
  readonly imageUri: string | null;

  /**
   * Whether a previous screenshot is available to display.
   *
   * @default false
   */
  readonly hasPreviousScreenshot: boolean;

  /**
   * Current screenshot data, or `null` when no data is available yet.
   */
  readonly screenshot: Screenshot | null;

  /**
   * Error that occurred while loading a screenshot to display (the random fetch or its image
   * preloading) on next/previous. Like, report, and save failures are surfaced through a dialog,
   * not this binding.
   */
  readonly loadError: LocalizedString | null;

  /**
   * Whether a save-image-to-disk operation is going on.
   */
  readonly isSaving: boolean;
}

interface SettableMenuState {
  /**
   * Whether the main game menu is visible or hidden by the user.
   *
   * @default true
   */
  readonly isMenuVisible: boolean;

  /**
   * Whether the UI is ready to display a new image, that includes:
   *
   * - The current image has been fully loaded.
   * - The next image has been fully preloaded.
   * - The current image has finished its fade-in animation (so there are no "jumps" in the animation,
   *   and there is no need for the user to be able to hit Next every .5 seconds).
   */
  readonly isReadyForNextImage: boolean;
}

const enableMainMenuSlideshow$ = lazyBindValue<boolean>(GROUP, 'enableMainMenuSlideshow', true);

const previousNeighbor$ = lazyBindValue<Screenshot | null>(GROUP, 'previousNeighbor', null);

const nextNeighbor$ = lazyBindValue<Screenshot | null>(GROUP, 'nextNeighbor', null);

const isInMainMenu$ = lazyBindValue<boolean>(GROUP, 'isInMainMenu', true);

const canAdvance$ = lazyBindValue<boolean>(GROUP, 'canAdvance', true);

const screenshot$ = lazyBindValue<Screenshot | null>(GROUP, 'screenshot', null);

const loadError$ = lazyBindValue<LocalizedString | null>(GROUP, 'loadError', null);

const isSaving$ = lazyBindValue<boolean>(GROUP, 'isSaving', false);

const photoModeCatalog$ = lazyBindValue<readonly PhotoModeProperty[]>(
  GROUP,
  'photoModeCatalog',
  []
);

const playset$ = lazyBindValue<PlaysetState | null>(GROUP, 'playset', null);

const viewerPlayset$ = lazyBindValue<readonly number[] | null>(GROUP, 'viewerPlayset', null);

export const previousScreenshotInputAction = bindInputAction(
  GROUP,
  'previousScreenshotInputAction'
);

export const nextScreenshotInputAction = bindInputAction(GROUP, 'nextScreenshotInputAction');

export const likeScreenshotInputAction = bindInputAction(GROUP, 'likeScreenshotInputAction');

export const toggleMenuInputAction = bindInputAction(GROUP, 'toggleMenuInputAction');

export const screenshotDetailsInputAction = bindInputAction(GROUP, 'screenshotDetailsInputAction');

const useSingletonMenuState = createSingletonHook<SettableMenuState>({
  isMenuVisible: true,
  isReadyForNextImage: true
});

/**
 * Whether the slideshow's UI crashed this session, which turns the main menu back to vanilla until
 * the UI reloads, rather than let the slideshow crash and report again in a loop.
 * UI-local: C# goes on believing the slideshow enabled.
 */
const useSingletonSlideshowCrash = createSingletonHook(false);

export function useHofMenuState(): [
  ReadonlyMenuState & SettableMenuState,
  Dispatch<SetStateAction<SettableMenuState>>
] {
  const settings = useModSettings();
  const [settableMenuState, setMenuState] = useSingletonMenuState();

  const isSlideshowEnabled = useIsSlideshowEnabled();
  const hasPreviousScreenshot = useValue(previousNeighbor$()) != null;
  const screenshot = useValue(screenshot$());
  const loadError = useValue(loadError$());
  const isSaving = useValue(isSaving$());

  const menuState: ReadonlyMenuState & SettableMenuState = {
    ...settableMenuState,
    isSlideshowEnabled,
    hasPreviousScreenshot,
    imageUri: deriveImageUri(screenshot, settings),
    screenshot,
    loadError,
    isSaving
  };

  return [menuState, setMenuState];
}

/**
 * Subscribes to the current slideshow screenshot, the entity backing the menu slideshow, and the
 * loading-screen background.
 */
export function useScreenshot(): Screenshot | null {
  return useValue(screenshot$());
}

/**
 * Lightweight selector that only subscribes to the slideshow-enabled flag.
 *
 * Prefer this over {@link useHofMenuState} in components that only need to know whether the HoF
 * slideshow is active: the full hook subscribes to every slideshow binding and would re-render
 * those components on unrelated updates.
 */
export function useIsSlideshowEnabled(): boolean {
  const isEnabled = useValue(enableMainMenuSlideshow$());
  const [hasCrashed] = useSingletonSlideshowCrash();

  return isEnabled && !hasCrashed;
}

/**
 * Turns the slideshow off for the session after its UI crashed, see {@link useIsSlideshowEnabled}.
 */
export function turnOffSlideshowAfterCrash(): void {
  useSingletonSlideshowCrash.set(true);
}

/**
 * Turns the slideshow back on after {@link turnOffSlideshowAfterCrash}, for tests: the flag lasts
 * the session otherwise.
 */
export function resetSlideshowCrash(): void {
  useSingletonSlideshowCrash.set(false);
}

/**
 * Lightweight selector that only subscribes to the menu-visibility flag.
 *
 * @see useIsSlideshowEnabled for the rationale.
 */
export function useIsMenuVisible(): boolean {
  const [{ isMenuVisible }] = useSingletonMenuState();

  return isMenuVisible;
}

/**
 * Lightweight selector for the splashscreen, subscribing only to the current image URI and the
 * can-advance flag (plus the stable setter to report readiness for the next image), rather than
 * every slideshow binding.
 *
 * @see useIsSlideshowEnabled for the rationale.
 */
export function useSplashscreenState(): readonly [
  Readonly<{ imageUri: string | null; canAdvance: boolean }>,
  Dispatch<SetStateAction<SettableMenuState>>
] {
  const settings = useModSettings();
  const [, setMenuState] = useSingletonMenuState();

  const canAdvance = useValue(canAdvance$());
  const screenshot = useValue(screenshot$());

  return [{ imageUri: deriveImageUri(screenshot, settings), canAdvance }, setMenuState];
}

/**
 * The current slideshow screenshot with its window neighbors (previous and look-ahead), plus
 * whether the game is on the main menu, which together drive the keep-alive image set.
 */
export interface KeepAliveScreenshotsState {
  readonly current: Screenshot | null;
  readonly prev: Screenshot | null;
  readonly next: Screenshot | null;
  readonly isInMainMenu: boolean;
}

/**
 * Subscribes to whether the game is on the main menu, where the slideshow shows, rather than in a
 * city or its pause menu.
 */
export function useIsInMainMenu(): boolean {
  return useValue(isInMainMenu$());
}

/**
 * Subscribes to the screenshot the slideshow will show next, which the conductor resolves while the
 * current one is still on screen.
 *
 * It is the seam for anything that must be ready before a slide arrives rather than once it has.
 */
export function useNextNeighbor(): Screenshot | null {
  return useValue(nextNeighbor$());
}

/**
 * Imperatively subscribes to the keep-alive screenshot window (current, neighbors, and in-menu
 * flag), invoking [listener] once with the current values and again on every change.
 *
 * This is a non-React subscription because the keep-alive nodes live directly on `document.body`,
 * outside the component tree (see `installKeepAliveImages`).
 *
 * @returns A disposer that ends all subscriptions.
 */
export function subscribeToKeepAliveScreenshots(
  listener: (state: KeepAliveScreenshotsState) => void
): () => void {
  const notify = (): void =>
    listener({
      current: screenshot$().value,
      prev: previousNeighbor$().value,
      next: nextNeighbor$().value,
      isInMainMenu: isInMainMenu$().value
    });

  const subscriptions = [
    screenshot$().subscribe(notify),
    previousNeighbor$().subscribe(notify),
    nextNeighbor$().subscribe(notify),
    isInMainMenu$().subscribe(notify)
  ];

  notify();

  return () => {
    for (const subscription of subscriptions) {
      subscription.dispose();
    }
  };
}

/**
 * Subscribes to the game's photo mode properties, in the game's order, empty until the mod has
 * read them, which it does once, on its first loading screen.
 */
export function usePhotoModeCatalog(): readonly PhotoModeProperty[] {
  return useValue(photoModeCatalog$());
}

/**
 * Serialization of C# `HallOfFame.Services.PlaysetState`: where the playset of the screenshot
 * {@link screenshotId} stands.
 */
export interface PlaysetState {
  readonly screenshotId: string;
  readonly status: 'loading' | 'loaded' | 'failed';
  // Most subscribed first, empty unless loaded.
  readonly mods: readonly Mod[];
}

/**
 * Subscribes to the playset last asked for with {@link loadPlayset}, `null` until then.
 */
export function usePlayset(): PlaysetState | null {
  return useValue(playset$());
}

/**
 * Asks for a screenshot's playset, answered through {@link usePlayset} at once when the mod already
 * holds it; also the retry after a failure.
 */
export function loadPlayset(screenshotId: string): void {
  trigger(GROUP, 'loadPlayset', screenshotId);
}

/**
 * The Paradox mod IDs of the viewer's active playset, `null` until read and when the read failed,
 * which the details window shows alike: no comparison.
 */
export function useViewerPlayset(): readonly number[] | null {
  return useValue(viewerPlayset$());
}

/**
 * Asks the mod to read the viewer's active playset afresh, which the details window does each
 * time it opens.
 */
export function readViewerPlayset(): void {
  trigger(GROUP, 'readViewerPlayset');
}

/**
 * Reports that the slideshow is mounted and able to display a screenshot.
 *
 * C# decides what that warrants and answers it idempotently, which is what lets this side carry no
 * memory of its own across a reload, which wipes the JS context.
 */
export function slideshowMounted(): void {
  trigger(GROUP, 'slideshowMounted');
}

export function previousScreenshot(): void {
  trigger(GROUP, 'previousScreenshot');
}

export function nextScreenshot(): void {
  trigger(GROUP, 'nextScreenshot');
}

export function saveScreenshot(): void {
  trigger(GROUP, 'saveScreenshot');
}

export function reportScreenshot(): void {
  trigger(GROUP, 'reportScreenshot');
}

export function likeScreenshot(): void {
  trigger(GROUP, 'likeScreenshot');
}

/**
 * Resolves the image URI to display from the current screenshot, picking the resolution variant
 * that matches the user's quality setting.
 *
 * The screenshot carries every resolution variant, and the UI selects one here rather than being
 * handed a pre-resolved URL: deriving live means a resolution-setting change updates the on-screen
 * image immediately, with no round-trip.
 */
export function deriveImageUri(
  screenshot: Screenshot | null,
  settings: ModSettings
): string | null {
  if (!screenshot) {
    return null;
  }

  switch (settings.screenshotResolution) {
    case 'fhd': {
      return screenshot.imageUrlFHD;
    }
    case '4k': {
      return screenshot.imageUrl4K;
    }
    default: {
      // oxlint-disable-next-line typescript/only-throw-error
      throw settings.screenshotResolution satisfies never;
    }
  }
}
