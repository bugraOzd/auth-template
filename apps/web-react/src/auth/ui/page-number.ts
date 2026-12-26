export const PAGE_SIZE = 20;

/** The page number in the URL, or 1 if there is none that can be used. */
export function toPage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}
