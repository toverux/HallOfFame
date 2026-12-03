import type { ModRegistrar } from 'cs2/modding';
import { guardExtension } from '../components/guard-extension';
import * as bindings from '../utils/bindings';
import { LogoScreenWrapper } from './logo-screen-wrapper';

export const register: ModRegistrar = moduleRegistry => {
  moduleRegistry.extend(
    'game-ui/overlay/logo-screen/logo-screen.tsx',
    'LogoScreen',
    guardExtension(LogoScreen => props => {
      const { enableLoadingScreenBackground } = bindings.useModSettings();

      return enableLoadingScreenBackground ? (
        <LogoScreenWrapper>
          <LogoScreen {...props} />
        </LogoScreenWrapper>
      ) : (
        <LogoScreen {...props} />
      );
    })
  );
};
