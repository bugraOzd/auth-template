# Change the mails

All mails share one design. Each mail only has its text and links.

| What                         | Where                                                              |
| ---------------------------- | ------------------------------------------------------------------ |
| Name, colors, font           | `apps/api/src/mail/mail-theme.ts`                                  |
| Logo                         | `apps/api/src/mail/logo.png`                                       |
| Layout                       | `apps/api/src/mail/render-mail.ts`                                 |
| Texts of the mails           | `apps/api/src/auth/account-mails.ts`                               |
| When a mail is sent, to whom | `apps/api/src/auth/account-mail.service.ts`                        |
| Sender                       | `MAIL_FROM` in `.env`, for example `My App <no-reply@example.com>` |

## Look

The name and the colors are the same as in the [web app](theming.md), but written down again, because most mail programs do not know the CSS variables and `light-dark()` of the web theme. A unit test fails when the two differ. If they should differ, remove `mail-theme.spec.ts`.

**Logo:** a PNG that is twice as wide and high as `logo` in `mail-theme.ts` says. It has to be visible on the light and the dark `raised` color. It is sent as a part of each mail, so keep the file small. After a change of `logo.svg` in the web app, export this file again. No test compares the two.

**Dark mode:** follows the device, not the choice in the web app. According to [caniemail.com](https://www.caniemail.com/features/css-at-media-prefers-color-scheme/), Apple Mail and most versions of Outlook use the dark colors. Gmail, Yahoo and Outlook for Windows do not. They show the light colors or change them on their own.

**Layout:** uses tables and `style` attributes, because Outlook for Windows and Gmail ignore much of what browsers know. Check on caniemail.com what you add.

## Texts

A mail is a subject and a list. A text is a paragraph, `button()` is for the one thing that the mail asks for, and `link()` for everything else:

```ts
export const resetPasswordMail = (url: string): MailContent => ({
  subject: 'Reset your password',
  body: [
    'Someone asked to reset the password of the account with this email address.',
    button('Set a new password', url),
    'The link works once and expires in 30 minutes.',
  ],
});
```

This makes both the HTML and the plain text version. All values are escaped, so HTML in a text shows up as text.

Keep the display name out of mails to addresses that are not verified. Anyone can register the address of someone else, and would choose what your application writes to them.

## Add a mail

**1.** Write the text, next to the feature it belongs to:

```ts
import { button, type MailContent } from '../mail/render-mail.js';

export const invoiceMail = (number: string, url: string): MailContent => ({
  subject: `Invoice ${number}`,
  body: ['Your invoice is ready.', button('Open invoice', url)],
});
```

**2.** Add `MailModule` to the `imports` of the module, and send the mail from a service:

```ts
constructor(@Inject(MAIL_PROVIDER) private readonly mail: MailProvider) {}

await this.mail.send(renderMail(email, invoiceMail(number, url)));
```

`send()` waits for the mail server and rejects when that fails. If the answer of a route must not show whether an account exists, send in the background, as `account-mail.service.ts` does with `BackgroundTasks`.

## See the result

With `pnpm dev`, use "Forgot your password?" in the web app. The mail arrives in Mailpit at http://localhost:8025, which also has a check for mail programs under "HTML Check". Mailpit shows mails in your browser. Before you rely on a new layout, send a mail to the programs that your users have.
