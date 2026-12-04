# src/utils/

## Responsibility
Small helpers with no React in them.

## Modules
- **formatting.ts** — `formatClock` (`01:15`), `formatLength` (`1 min 15 s`), `formatDay` (`Today`, `Yesterday`, a date), `formatTime`, `formatMoment`.
- **saveImageToDevice.ts** — saves a note's picture to `Pictures/Synapse Notes` through the native `ImageSaver` plugin, or downloads it in a browser. Returns the message to show.
