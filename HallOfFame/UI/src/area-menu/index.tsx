/**
 * Extensions for menu UI components. Each one falls back to its vanilla component on a crash, and a
 * crash in any of them turns the slideshow off for the session, so the whole main menu turns back
 * to vanilla.
 */

import { AutoNavigationScope } from 'cs2/input';
import type { ModRegistrar } from 'cs2/modding';
import { CreatorDashboard } from '../components/creator-dashboard/creator-dashboard';
import { guardExtension } from '../components/guard-extension';
import { ModErrorBoundary } from '../components/mod-error-boundary';
import * as bindings from '../utils/bindings';
import { MasterScreenPortal } from './master-screen-portal';
import { MenuSplashscreen } from './menu-splashscreen';

export const register: ModRegistrar = moduleRegistry => {
  moduleRegistry.extend(
    'game-ui/menu/components/menu-ui-backdrops/menu-ui-backdrops.tsx',
    'MenuUIBackdrops',
    guardExtension(
      MenuUIBackdrops => props => {
        const isSlideshowEnabled = bindings.useIsSlideshowEnabled();

        return isSlideshowEnabled ? <></> : <MenuUIBackdrops {...props} />;
      },
      bindings.turnOffSlideshowAfterCrash
    )
  );

  moduleRegistry.extend(
    'game-ui/menu/components/menu-ui.tsx',
    'MenuUI',
    guardExtension(
      COMenuUI => props => {
        const isSlideshowEnabled = bindings.useIsSlideshowEnabled();

        // The dashboard outside the slideshow, which the settings can turn off, and outside the
        // master screen, which the options page replaces: the options' button opens it too.
        // The menu sits in a focus controller hosting a single child, so the two share a scope that
        // takes the menu's place there.
        // Each in a boundary of its own, so a crash in one never takes the other down: the
        // dashboard stays in the menu when the slideshow crashes.
        return (
          <>
            {isSlideshowEnabled && (
              <ModErrorBoundary onCrash={bindings.turnOffSlideshowAfterCrash}>
                <MenuSplashscreen />
              </ModErrorBoundary>
            )}
            <AutoNavigationScope>
              <COMenuUI {...props} />
              <ModErrorBoundary>
                <CreatorDashboard />
              </ModErrorBoundary>
            </AutoNavigationScope>
          </>
        );
      },
      bindings.turnOffSlideshowAfterCrash
    )
  );

  moduleRegistry.extend(
    'game-ui/menu/components/shared/master-screen/master-screen.tsx',
    'MasterScreen',
    guardExtension(
      COMasterScreen => props => {
        const isSlideshowEnabled = bindings.useIsSlideshowEnabled();

        return isSlideshowEnabled ? (
          <MasterScreenPortal>
            <COMasterScreen {...props} />
          </MasterScreenPortal>
        ) : (
          <COMasterScreen {...props} />
        );
      },
      bindings.turnOffSlideshowAfterCrash
    )
  );
};
