import type { MailMessage } from './mail-provider.js';

export interface MailContent {
  subject: string;
  paragraphs: string[];
  link?: { label: string; url: string };
  /** Shown after the link. */
  footer?: string[];
}

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);

const paragraph = (html: string) => `<p>${html}</p>`;

/** Builds the text and HTML versions. Everything is escaped here, so no caller can forget it. */
export function renderMail(
  to: string,
  { subject, paragraphs, link, footer = [] }: MailContent,
): MailMessage {
  const text = [...paragraphs, ...(link ? [`${link.label}:\n${link.url}`] : []), ...footer];
  const html = [
    ...paragraphs.map((value) => paragraph(escapeHtml(value))),
    ...(link ? [paragraph(`<a href="${escapeHtml(link.url)}">${escapeHtml(link.label)}</a>`)] : []),
    ...footer.map((value) => paragraph(escapeHtml(value))),
  ];
  return {
    to,
    subject,
    text: `${text.join('\n\n')}\n`,
    html: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="font-family: sans-serif; line-height: 1.5">
${html.join('\n')}
</body>
</html>
`,
  };
}
