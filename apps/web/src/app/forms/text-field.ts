import { Component, computed, input, signal } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';

let nextId = 0;

/** A labelled input that shows its errors and connects them for screen readers. */
@Component({
  selector: 'app-text-field',
  imports: [FormField],
  template: `
    <label [for]="id">{{ label() }}</label>
    <input
      [id]="id"
      [type]="visible() ? 'text' : type()"
      [formField]="field()"
      [attr.autocomplete]="autocomplete()"
      [attr.aria-invalid]="error() ? true : null"
      [attr.aria-describedby]="describedBy()"
    />
    @if (type() === 'password') {
      <button
        type="button"
        class="link"
        [attr.aria-pressed]="visible()"
        [attr.aria-controls]="id"
        (click)="visible.set(!visible())"
      >
        Show {{ label().toLowerCase() }}
      </button>
    }
    @if (hint()) {
      <p class="hint" [id]="id + '-hint'">{{ hint() }}</p>
    }
    @if (error()) {
      <p class="error" [id]="id + '-error'">{{ error() }}</p>
    }
  `,
})
export class TextField {
  readonly label = input.required<string>();
  readonly field = input.required<FieldTree<string>>();
  readonly type = input<'text' | 'email' | 'password'>('text');
  readonly autocomplete = input('off');
  readonly hint = input('');

  protected readonly id = `field-${String(nextId++)}`;
  protected readonly visible = signal(false);
  protected readonly error = computed(() => {
    const state = this.field()();
    return state.touched() ? state.errors()[0]?.message : undefined;
  });
  protected readonly describedBy = computed(() => {
    const ids = [this.hint() && `${this.id}-hint`, this.error() && `${this.id}-error`];
    return ids.filter(Boolean).join(' ') || null;
  });
}
