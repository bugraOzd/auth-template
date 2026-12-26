import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export const PAGE_SIZE = 20;

/** For the `page` input of a route: the number in the URL, or 1 if that is not a page. */
export function toPage(value: unknown): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** Links to the other pages of a list. The page is in the URL, so "back" works. */
@Component({
  selector: 'app-pager',
  imports: [RouterLink],
  template: `
    <nav class="pager" aria-label="Pages">
      @if (page() > 1) {
        <a routerLink="." [queryParams]="{ page: page() - 1 }">Previous</a>
      }
      <span>Page {{ page() }} of {{ pages() }}</span>
      @if (page() < pages()) {
        <a routerLink="." [queryParams]="{ page: page() + 1 }">Next</a>
      }
    </nav>
  `,
})
export class Pager {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
}
