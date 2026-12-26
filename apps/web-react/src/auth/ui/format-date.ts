// Swedish dates look like 2026-01-31 14:05:09, in the time zone of the device.
const LOCALE = 'sv-SE';

export const formatDate = (iso: string): string => new Date(iso).toLocaleDateString(LOCALE);
export const formatTime = (iso: string): string => new Date(iso).toLocaleString(LOCALE);
