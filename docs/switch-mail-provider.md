# Switch the mail provider

## With SMTP

Most mail services offer SMTP. Then no code changes, only the configuration:

```ini
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=…
SMTP_PASS=…
MAIL_FROM=no-reply@example.com
```

Port 465 uses TLS from the start, other ports switch to it with STARTTLS. In production, no mail is sent without TLS.

Docker Compose sends all mails to Mailpit, whatever `.env` says. To try a real server from there, remove `SMTP_HOST` and `SMTP_PORT` from the service `api` in `compose.yaml`.

## With an HTTP API

This example uses the [API of Resend](https://resend.com/docs/api-reference/emails/send-email). It compiles, but no mail has been sent with it.

**1.** Add the key in `apps/api/src/config/config.ts`, to `SECRET_KEYS` and to the schema. Remove the `SMTP_*` variables there, including the pair in `PAIRS`, or make them optional, because the API does not start without `SMTP_HOST` and `SMTP_PORT`.

```ts
RESEND_API_KEY: z.string(),
```

**2.** Implement `MailProvider`, for example in `apps/api/src/mail/resend-mail.provider.ts`:

```ts
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import type { MailMessage, MailProvider } from './mail-provider.js';

@Injectable()
export class ResendMailProvider implements MailProvider {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async send({ to, subject, text, html, images }: MailMessage): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.config.MAIL_FROM,
        to: [to],
        subject,
        text,
        html,
        attachments: images.map(({ cid, filename, contentType, content }) => ({
          content_id: cid,
          filename,
          content_type: contentType,
          content: content.toString('base64'),
        })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new MailApiError(response.status);
  }
}

class MailApiError extends Error {
  readonly code: string;

  constructor(status: number) {
    super('The mail service refused the message');
    this.code = `HTTP_${String(status)}`;
  }
}
```

**3.** Bind it in `apps/api/src/mail/mail.module.ts`:

```ts
providers: [{ provide: MAIL_PROVIDER, useClass: ResendMailProvider }],
```

The e2e tests read mails from Mailpit over SMTP. To keep them, choose the provider in `MailModule` by configuration instead of replacing it.

## What a provider has to do

- **Reject when the mail was not accepted.** The caller logs the failure. Only the `code` or the name of the error is logged, because messages can contain addresses.
- **Send `images` with their `cid`.** The HTML version refers to them. Without them, the logo is missing.
- **Have a timeout.** A shutdown waits for mails that are being sent.
- **Not log** the recipient, the text or the link. The links let their owner log in.
- **Turn off link tracking** at the mail service. It rewrites links, so that the token goes through the servers of the service.

There is one attempt per mail and no queue. A crash loses mails that are being sent, see [open questions](OPEN_QUESTIONS.md).

To change the texts, the layout or the look, see [Change the mails](mails.md).
