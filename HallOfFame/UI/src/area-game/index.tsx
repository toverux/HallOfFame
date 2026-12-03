/**
 * Extensions for in-game UI components.
 * Each one sits in an error boundary: an appended component disappears on a crash, an extension
 * falls back to its vanilla component.
 */

import type { ModRegistrar } from 'cs2/modding';
import { CreatorDashboard } from '../components/creator-dashboard/creator-dashboard';
import { guardExtension } from '../components/guard-extension';
import { ModErrorBoundary } from '../components/mod-error-boundary';
import { PhotoModePanelPortal } from './photo-mode-panel-portal';
import { ScreenshotUploadPanel } from './screenshot-upload-panel';
import { UniversalModMenuButton } from './universal-mod-menu-button';

export const register: ModRegistrar = moduleRegistry => {
  // Functions rather than the components themselves: `append` takes any other value for a module
  // name, and throws on finding no module by that name.
  moduleRegistry.append('Game', () => (
    <ModErrorBoundary>
      <ScreenshotUploadPanel />
    </ModErrorBoundary>
  ));

  moduleRegistry.append('Game', () => (
    <ModErrorBoundary>
      <CreatorDashboard />
    </ModErrorBoundary>
  ));

  moduleRegistry.append('UniversalModMenu', () => (
    <ModErrorBoundary>
      <UniversalModMenuButton />
    </ModErrorBoundary>
  ));

  moduleRegistry.extend(
    'game-ui/game/components/photo-mode/photo-mode-panel.tsx',
    'PhotoModePanel',
    guardExtension(COPanel => props => (
      <PhotoModePanelPortal>
        <COPanel {...props} />
      </PhotoModePanelPortal>
    ))
  );
};
