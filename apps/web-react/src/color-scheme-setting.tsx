/** The same key as in color-scheme.js of the theme, which applies the choice at the next visit. */
const KEY = 'color-scheme';

function choose(value: string): void {
  const root = document.documentElement;
  if (value) root.dataset['colorScheme'] = value;
  else delete root.dataset['colorScheme'];
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    // The browser blocks the storage. The choice lasts until the page is closed.
  }
}

/** Lets the user choose light or dark. "System" follows the device and stores nothing. */
export function ColorSchemeSetting() {
  return (
    <>
      <label htmlFor="color-scheme">Color scheme</label>
      <select
        id="color-scheme"
        defaultValue={document.documentElement.dataset['colorScheme'] ?? ''}
        onChange={(event) => {
          choose(event.target.value);
        }}
      >
        <option value="">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </>
  );
}
