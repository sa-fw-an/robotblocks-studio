import { definePlugin } from '@rbs/plugin-api';
import type { Booking, ExporterDefinition } from '@rbs/plugin-api';

const TIME_DECIMALS = 3;

// One line per booking, like `0.500 stage.drawing {"kind":"line",…}`, in the order they were booked.
function bookingLine(booking: Booking): string {
  return `${booking.runTime.toFixed(TIME_DECIMALS)} ${booking.name} ${JSON.stringify(booking.data)}`;
}

/** A tiny exporter that proves the exporter contract end to end: it writes a headless render's bookings as text. Used only in tests, never shipped. */
const BOOKINGS_EXPORTER: ExporterDefinition = {
  name: 'bookings',
  label: 'sample.bookings',
  extension: 'txt',
  mimeType: 'text/plain',
  async run(_project, ctx) {
    const render = await ctx.render({ maxTime: 10 });
    return `${render.bookings.map(bookingLine).join('\n')}\n`;
  },
};

/** The test-only `sample` plugin, which adds the example exporter. */
export const SAMPLE_PLUGIN = definePlugin({ exporters: [BOOKINGS_EXPORTER] });
