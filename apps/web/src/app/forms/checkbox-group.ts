import { Component, input, model } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

export interface CheckboxOption {
  value: string;
  label: string;
}

/** Chooses any number of options. Its value is the list of the chosen ones. */
@Component({
  selector: 'app-checkbox-group',
  template: `
    <fieldset>
      <legend>{{ legend() }}</legend>
      @if (hint()) {
        <p class="hint">{{ hint() }}</p>
      }
      @for (option of options(); track option.value) {
        <label class="checkbox">
          <input
            type="checkbox"
            [checked]="value().includes(option.value)"
            (change)="toggle(option.value)"
          />
          {{ option.label }}
        </label>
      } @empty {
        <p>There is nothing to choose yet.</p>
      }
    </fieldset>
  `,
})
export class CheckboxGroup implements FormValueControl<readonly string[]> {
  readonly legend = input.required<string>();
  readonly options = input.required<readonly CheckboxOption[]>();
  readonly hint = input('');
  readonly value = model<readonly string[]>([]);

  protected toggle(option: string): void {
    this.value.update((chosen) =>
      chosen.includes(option) ? chosen.filter((other) => other !== option) : [...chosen, option],
    );
  }
}
