import { email, required, type SchemaPath, validate } from '@angular/forms/signals';

const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;

export const PASSWORD_HINT = `At least ${String(PASSWORD_MIN)} characters. A few random words work well.`;

export function emailRules(path: SchemaPath<string>): void {
  required(path, { message: 'Enter your email address.' });
  email(path, { message: 'Enter an email address like name@example.com.' });
}

/** The same limits as in the API, which also refuses common passwords. */
export function newPasswordRules(path: SchemaPath<string>): void {
  required(path, { message: 'Enter a password.' });
  // Not maxLength(): it sets the HTML attribute, and the browser would shorten a long password
  // that is pasted without telling the user.
  validate(path, ({ value }) => {
    const { length } = value();
    if (length > 0 && length < PASSWORD_MIN) {
      return { kind: 'tooShort', message: `Use at least ${String(PASSWORD_MIN)} characters.` };
    }
    if (length > PASSWORD_MAX) {
      return { kind: 'tooLong', message: `Use at most ${String(PASSWORD_MAX)} characters.` };
    }
    return null;
  });
}

export function requiredText(path: SchemaPath<string>, message: string): void {
  required(path, { message });
  validate(path, ({ value }) =>
    value() !== '' && value().trim() === '' ? { kind: 'blank', message } : null,
  );
}
