/* global document, localStorage */
// Applies the choice of light or dark before the page is drawn. The app would do it too late.
try {
  const choice = localStorage.getItem('color-scheme');
  if (choice === 'light' || choice === 'dark') {
    document.documentElement.dataset.colorScheme = choice;
  }
} catch {
  // The browser blocks the storage. The system decides.
}
