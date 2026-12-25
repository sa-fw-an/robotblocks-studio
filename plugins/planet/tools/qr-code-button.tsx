import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { QrCodeService } from '../../qr-code/services';
import type { Planet } from './use-planet';

type QrCodeButtonProps = { planet: Planet; link: string; title: string };

/** Shows a link as a QR code, for a phone to scan. There is no button while the qr-code plugin is off. */
export function QrCodeButton({ planet, link, title }: QrCodeButtonProps): ReactNode {
  const qrCode = planet.api.services.find<QrCodeService>('qr-code');
  if (qrCode === undefined) return null;
  return (
    <button
      type="button"
      className="planet-button"
      onClick={() => {
        qrCode.show({ link, title });
      }}
    >
      <Icon name="qrCode" />
      {planet.api.text.find('viewer.showQrCode')}
    </button>
  );
}
