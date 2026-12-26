import { DatePipe, KeyValuePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, input } from '@angular/core';
import type { AuditEntry, Page } from '../api/models';
import { latestValue } from '../ui/latest-value';
import { LoadState } from '../ui/load-state';
import { PAGE_SIZE, Pager, toPage } from '../ui/pager';

@Component({
  selector: 'app-audit',
  imports: [DatePipe, KeyValuePipe, LoadState, Pager],
  template: `
    <h1>Audit log</h1>
    <app-load-state [resource]="entries" />
    @if (list(); as list) {
      <div class="table" role="region" aria-label="Audit log" tabindex="0">
        <table>
          <thead>
            <tr>
              <th scope="col">Time (local)</th>
              <th scope="col">Event</th>
              <th scope="col">User ID</th>
              <th scope="col">Details</th>
              <th scope="col">IP</th>
              <th scope="col">Browser</th>
            </tr>
          </thead>
          <tbody>
            @for (entry of list.items; track entry.id) {
              <tr>
                <td>{{ entry.createdAt | date: 'yyyy-MM-dd HH:mm:ss' }}</td>
                <td>{{ entry.event }}</td>
                <td class="small">{{ entry.userId ?? '–' }}</td>
                <td class="small">
                  @for (detail of entry.metadata | keyvalue; track detail.key) {
                    <div>{{ detail.key }}: {{ text(detail.value) }}</div>
                  }
                </td>
                <td>{{ entry.ip ?? '–' }}</td>
                <td class="small">{{ entry.userAgent ?? '–' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()" [total]="list.total" />
    }
  `,
})
export class Audit {
  /** From the address. */
  readonly page = input(1, { transform: toPage });

  protected readonly entries = httpResource<Page<AuditEntry>>(() => ({
    url: '/api/audit',
    params: { page: this.page(), pageSize: PAGE_SIZE },
  }));
  protected readonly list = latestValue(this.entries);

  protected text(value: string | string[]): string {
    return Array.isArray(value) ? value.join(', ') || 'none' : value;
  }
}
