import type { HttpResourceRef } from '@angular/common/http';
import { Component, computed, input } from '@angular/core';
import { errorMessage } from '../api/error-message';

/** Says that a list is loading or could not be loaded. */
@Component({
  selector: 'app-load-state',
  template: `
    <p role="status">{{ resource().isLoading() ? 'Loading…' : '' }}</p>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
      <button type="button" (click)="resource().reload()">Try again</button>
    }
  `,
})
export class LoadState {
  readonly resource = input.required<HttpResourceRef<unknown>>();
  protected readonly error = computed(() => {
    const error = this.resource().error();
    return error && errorMessage(error);
  });
}
