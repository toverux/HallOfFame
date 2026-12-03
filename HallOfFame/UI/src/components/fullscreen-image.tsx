import {
  ActiveControlSchemeInputHint,
  type InputActions,
  InputActionConsumer,
  navActions
} from 'cs2/input';
import { Button, Icon } from 'cs2/ui';
import { type ReactElement, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useImageLoaded } from '../utils/use-image-loaded';
import * as styles from './fullscreen-image.module.scss';

/**
 * Shows an image whole over the entire screen, above every piece of the game's UI, with a close
 * button naming the key that closes it, so the way out is visible.
 * It opens on `placeholderSrc`, an image already decoded at the same framing, and lays `src` over
 * it once loaded, so a large image comes into focus rather than popping in over a black screen.
 * It closes on that button, on Back, and on a click anywhere.
 */
export function FullscreenImage({
  src,
  placeholderSrc,
  onClose
}: Readonly<{ src: string; placeholderSrc: string; onClose: () => void }>): ReactElement {
  const actions = useMemo(
    (): InputActions => ({
      // Taking a gamepad's navigation and Select keeps them from moving the focus over the controls
      // under the image and pressing one unseen: the input stack hands an action to the first
      // consumer from its top that takes it, this newest one (the game bundle's
      // `dispatchInputEvent`, and checked in the game by sending them).
      ...Object.fromEntries(navActions.map(action => [action, takeAction])),
      Back: onClose
    }),
    [onClose]
  );

  const isLoaded = useImageLoaded(src);

  return createPortal(
    // Photo mode keeps its focus outside the path Back travels along, so a consumer waiting for
    // focus would never hear it: this one listens whatever holds the focus.
    <InputActionConsumer actions={actions} ignoreFocusState={true}>
      <div
        className={styles.fullscreenImage}
        onClick={event => {
          // React bubbles a click through the portal along the component tree, up to the caller's
          // own handlers, where a shortcut that maximizes the image would reopen it.
          event.stopPropagation();
          onClose();
        }}>
        <div
          className={styles.fullscreenImageLayer}
          style={{ backgroundImage: `url(${placeholderSrc})` }}
        />

        <div
          className={styles.fullscreenImageLayer}
          style={{ backgroundImage: `url(${src})`, opacity: isLoaded ? 1 : 0 }}
        />

        <Button
          variant='flat'
          className={styles.fullscreenImageClose}
          selectSound='close-menu'
          // The click reaching the image already closes it.
          onClick={stopPropagation}
          onSelect={onClose}>
          <Icon
            src='Media/Glyphs/Close.svg'
            tinted={true}
            className={styles.fullscreenImageCloseIcon}
          />

          <ActiveControlSchemeInputHint
            action='Back'
            // The key's name alone, without the frame the game draws around a key: the button
            // already frames it.
            theme={keyTheme}
          />
        </Button>
      </div>
    </InputActionConsumer>,
    document.body
  );
}

const keyTheme = { button: styles.fullscreenImageCloseKey };

function stopPropagation(event: { stopPropagation: () => void }): void {
  event.stopPropagation();
}

function takeAction(): void {
  // Taken, doing nothing: anything but `false` ends the action's way down the input stack.
}
