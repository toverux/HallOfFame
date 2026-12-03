import classNames from 'classnames';
import { Button } from 'cs2/ui';
import type { ReactElement } from 'react';
import expandSolidSrc from '../icons/fontawesome/expand-solid.svg';
import { useTranslate } from '../utils';
import { Tooltip } from './tooltip';
import * as styles from './maximize-button.module.scss';

/**
 * The round button in the bottom-right corner of an image, its positioned parent, on whose
 * `onSelect` the caller shows that image full screen through `FullscreenImage`.
 */
export function MaximizeButton({
  isDisabled,
  onSelect,
  className
}: Readonly<{ isDisabled: boolean; onSelect: () => void; className?: string }>): ReactElement {
  const translate = useTranslate();

  return (
    // Keyed under the upload panel, the first to show this button.
    <Tooltip tooltip={translate('HallOfFame.UI.Game.ScreenshotUploadPanel.MAXIMIZE_TOOLTIP')}>
      <Button
        variant='round'
        src={expandSolidSrc}
        tinted={true}
        disabled={isDisabled}
        selectSound='open-panel'
        onSelect={onSelect}
        className={classNames(styles.maximizeButton, className)}
      />
    </Tooltip>
  );
}
