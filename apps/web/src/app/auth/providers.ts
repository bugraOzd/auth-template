import { httpResource } from '@angular/common/http';
import { computed, type Signal } from '@angular/core';

const LABELS: Record<string, string | undefined> = { google: 'Google', github: 'GitHub' };

/** A provider without an entry above still works and is shown with its technical name. */
export const providerLabel = (name: string): string => LABELS[name] ?? name;

/** The login providers that are turned on in the API. Empty while loading or after an error. */
export function injectProviders(): Signal<string[]> {
  const resource = httpResource<{ providers: string[] }>(() => '/api/auth/providers');
  return computed(() => (resource.hasValue() ? resource.value().providers : []));
}
