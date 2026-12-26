import type { Options } from '../src/options.ts';

export const DEFAULTS: Options = {
  name: 'my-app',
  providers: ['google', 'github'],
  smtp: null,
  mailFrom: 'no-reply@example.com',
  adminUi: true,
  adminEmail: null,
};

const PROVIDER_CHOICES: Options['providers'][] = [['google', 'github'], ['google'], ['github'], []];

/** Every combination of features. */
export const COMBINATIONS = PROVIDER_CHOICES.flatMap((providers) =>
  [true, false].flatMap((adminUi) =>
    [null, { host: 'smtp.example.com', port: 465 }].map((smtp) => ({
      title: [
        `login with ${providers.join(' and ') || 'no provider'}`,
        adminUi ? 'admin pages' : 'no admin pages',
        smtp ? 'mail server' : 'Mailpit',
      ].join(', '),
      options: { ...DEFAULTS, providers, adminUi, smtp },
    })),
  ),
);
