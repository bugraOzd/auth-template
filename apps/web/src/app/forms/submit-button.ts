import { Component, computed, inject } from '@angular/core';
import { FormRoot } from '@angular/forms/signals';

/**
 * The submit button of a form, with the errors that belong to no single field. It is never
 * disabled: that would take the focus away, and a second submit is ignored anyway.
 */
@Component({
  selector: 'app-submit-button',
  template: `
    <div role="alert">
      @for (error of state().errors(); track error) {
        <p class="error">{{ error.message }}</p>
      }
    </div>
    <button type="submit" [attr.aria-disabled]="state().submitting() ? true : null">
      <ng-content />
    </button>
  `,
})
export class SubmitButton {
  private readonly form = inject<FormRoot<unknown>>(FormRoot);
  protected readonly state = computed(() => this.form.fieldTree()());
}
