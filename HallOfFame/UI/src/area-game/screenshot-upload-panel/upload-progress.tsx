import classNames from 'classnames';
import { Portal } from 'cs2/ui';
import { useRem } from 'cs2/utils';
import { memo, type ReactElement, useEffect, useRef, useState } from 'react';
import { createSingletonHook, getClassesModule, useTranslate } from '../../utils';
import type * as bindings from '../../utils/bindings';
import {
  ConfettiEffect,
  type ConfettiEffectProps
} from '../../vanilla-modules/game-ui/common/effects/confetti-effect/confetti-effect';
import {
  LoadingProgress,
  loadingProgressVanillaProps
} from '../../vanilla-modules/game-ui/overlay/logo-screen/loading/loading-progress';
import { getUploadProgressHintText } from './screenshot-upload-panel-utils';
import * as styles from './upload-progress.module.scss';

const coLoadingStyles = getClassesModule(
  'game-ui/overlay/logo-screen/loading/loading.module.scss',
  ['progress']
);

/**
 * The game's own highlight colors, as variables so the burst follows its theme.
 * Module-level, as the effect regenerates its particles whenever the array's identity changes.
 */
const confettiColors = [
  'var(--accentColorLight)',
  'var(--highlightBrightBlue)',
  'var(--gradientHighlightEnd)',
  'var(--highlightGreen)',
  'var(--normalTextColor)'
] as const;

type BurstOffsetPx = NonNullable<ConfettiEffectProps['positionOffset']>;

/**
 * How far below the success icon's bottom the confetti burst starts.
 */
const CONFETTI_DROP_REM = 24;

// oxlint-disable-next-line unicorn/no-useless-undefined - required
const useUploadSuccessImageUri = createSingletonHook<string | undefined>(undefined);

export const ScreenshotUploadProgress = memo(
  ({ uploadProgress }: Readonly<{ uploadProgress: bindings.JsonUploadProgress }>): ReactElement => {
    const translate = useTranslate();

    const [successImageUri, setSuccessImageUri] = useUploadSuccessImageUri();

    // The game's rem follows the height wider than 16:9 and is 1px with Interface Scaling off.
    const pxPerRem = useRem();

    const rootRef = useRef<HTMLDivElement>(null);

    const iconRef = useRef<HTMLImageElement>(null);

    // Local state, unlike the success image, so a remount of the panel does not replay the burst.
    const [confettiOffsetPx, setConfettiOffsetPx] = useState<BurstOffsetPx>();

    // This useEffect is used to display the success image after the upload is complete, but only
    // after some time so the progress circles have finished animating.
    useEffect(() => {
      // Normal/in progress state, hide the success image.
      if (!uploadProgress.isComplete) {
        setSuccessImageUri(undefined);
        setConfettiOffsetPx(undefined);
      }
      // Upload is complete, and the success image is not shown yet, display it after the progress
      // animation is done.
      else if (uploadProgress.isComplete && !successImageUri) {
        setTimeout(() => {
          setSuccessImageUri(getRandomUploadSuccessImage());

          // The icon has its layout two frames later, as its scale-up starts: aim the burst then.
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              setConfettiOffsetPx(
                rootRef.current && iconRef.current
                  ? getBurstOffsetPx(rootRef.current, iconRef.current)
                  : undefined
              );
            });
          });
          // oxlint-disable-next-line no-magic-numbers
        }, 1500 /* This is roughly the takes it takes for the animation */);
      }
    }, [uploadProgress, successImageUri, setSuccessImageUri]);

    // noinspection HtmlRequiredAltAttribute
    return (
      // The confetti portals into this overlay, whose bounds clip it to the upload panel.
      <Portal.ContainerProvider>
        <div ref={rootRef} className={styles.uploadProgress}>
          <div className={styles.uploadProgressBackgroundColor} />

          {successImageUri && confettiOffsetPx && (
            <ConfettiEffect
              particleCount={50}
              colors={confettiColors}
              positionOffset={{
                x: confettiOffsetPx.x / pxPerRem,
                y: confettiOffsetPx.y / pxPerRem + CONFETTI_DROP_REM
              }}
            />
          )}

          <div
            className={classNames(styles.uploadProgressContent, {
              [styles.uploadProgressContentUploadSuccess]: successImageUri != null
            })}>
            {successImageUri ? (
              <img
                ref={iconRef}
                src={successImageUri}
                width={loadingProgressVanillaProps.size}
                height={loadingProgressVanillaProps.size}
                // This class, which is applied to <LoadingProgress /> by the game, can be reused as-is
                // for the image.
                className={coLoadingStyles.progress}
              />
            ) : (
              <LoadingProgress
                {...loadingProgressVanillaProps}
                progress={[
                  uploadProgress.globalProgress,
                  uploadProgress.processingProgress,
                  uploadProgress.uploadProgress
                ]}
              />
            )}

            <div className={styles.uploadProgressContentHint}>
              {getUploadProgressHintText(translate, uploadProgress)}
            </div>
          </div>
        </div>
      </Portal.ContainerProvider>
    );
  }
);

/**
 * Where the success icon's bottom sits from the center of the confetti's portal container, where
 * the burst starts.
 * The success scale-up drifts the icon a few pixels from where it is measured here.
 */
function getBurstOffsetPx(container: HTMLElement, icon: HTMLElement): BurstOffsetPx {
  const containerRect = container.getBoundingClientRect();

  const iconRect = icon.getBoundingClientRect();

  return {
    x: iconRect.left + iconRect.width / 2 - containerRect.left - containerRect.width / 2,
    y: iconRect.bottom - containerRect.top - containerRect.height / 2
  };
}

function getRandomUploadSuccessImage(): string {
  const images = [
    'Media/Game/Climate/Sun.svg',
    'Media/Game/Icons/Content.svg',
    'Media/Game/Icons/Happy.svg',
    'Media/Game/Icons/TouristAttractions.svg',
    'Media/Game/Icons/Trophy.svg',
    'Media/Game/Notifications/LeveledUp.svg'
  ];

  // oxlint-disable-next-line typescript/no-non-null-assertion
  return images[Math.floor(Math.random() * images.length)]!;
}
