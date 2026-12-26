import { Component } from '@angular/core';

/** The same key as in theme/color-scheme.js, which applies the choice at the next visit. */
const KEY = 'color-scheme';

/** Lets the user choose light or dark. "System" follows the device and stores nothing. */
@Component({
  selector: 'app-color-scheme-setting',
  template: `
    <label for="color-scheme">Color scheme</label>
    <select #select id="color-scheme" (change)="choose(select.value)">
      @for (option of options; track option.value) {
        <option [value]="option.value" [selected]="option.value === initial">
          {{ option.label }}
        </option>
      }
    </select>
  `,
})
export class ColorSchemeSetting {
  protected readonly options = [
    { value: '', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  protected readonly initial = document.documentElement.dataset['colorScheme'] ?? '';

  protected choose(value: string): void {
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
}
