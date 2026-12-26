import type { WritableSignal } from '@angular/core';
import { type FieldTree, form, type SchemaFn, type ValidationError } from '@angular/forms/signals';
import { apiMessages, errorMessage } from '../api/error-message';

/**
 * A form that is sent to the API. What the API refuses is shown at the field it is about, or above
 * the button. If fields are not valid, the first one gets the focus. Call it like `form()`.
 */
export function apiForm<T extends object>(
  model: WritableSignal<T>,
  rules: SchemaFn<T>,
  save: (value: NoInfer<T>) => Promise<unknown>,
): FieldTree<T> {
  return form(model, rules, {
    submission: {
      action: async (submitted) => {
        try {
          await save(submitted().value());
          return undefined;
        } catch (error) {
          return toFormErrors(submitted as FieldTree<object>, error);
        }
      },
      onInvalid: (submitted) => {
        submitted().errorSummary()[0]?.fieldTree().focusBoundControl();
      },
    },
  });
}

/** The API names the field in validation messages, as in `password: This password is too common`. */
function toFormErrors(
  form: FieldTree<object>,
  error: unknown,
): ValidationError.WithOptionalFieldTree[] {
  const fields = form as unknown as Record<string, FieldTree<unknown> | undefined>;
  const names = Object.keys(form().value());
  const fieldErrors = apiMessages(error).flatMap((text) => {
    const [, name = '', message = ''] = /^(\w+): (.+)$/s.exec(text) ?? [];
    const fieldTree = names.includes(name) ? fields[name] : undefined;
    return fieldTree ? [{ kind: 'server', message, fieldTree }] : [];
  });
  if (fieldErrors.length === 0) return [{ kind: 'server', message: errorMessage(error) }];
  fieldErrors[0]?.fieldTree().focusBoundControl();
  return fieldErrors;
}
