import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { QrCodeService } from '../../qr-code/services';
import type { Planet } from './use-planet';

type QrCodeButtonProps = { planet: Planet; link: string; title: string };

/** Shows a link as a QR code, for a phone to scan. */
export function QrCodeButton({ planet, link, title }: QrCodeButtonProps): ReactNode {
  return (
    <button
      type="button"
      className="planet-button"
      onClick={() => {
        planet.api.services.get<QrCodeService>('qr-code').show({ link, title });
      }}
    >
      <Icon name="qrCode" />
      {planet.api.text.find('viewer.showQrCode')}
    </button>
  );
}
