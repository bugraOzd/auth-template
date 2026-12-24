import { describe, expect, it } from 'vitest';
import { renderMail } from './render-mail.js';

describe('renderMail', () => {
  it('escapes every value in the HTML version only', () => {
    const hostile = `<b>"Tom" & 'Jo'</b>`;
    const escaped = '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jo&#39;&lt;/b&gt;';
    const mail = renderMail('to@example.com', {
      subject: hostile,
      paragraphs: [hostile],
      link: { label: hostile, url: 'https://app.example.com/?a="b"' },
      footer: [hostile],
    });
    expect(mail.html.split(escaped)).toHaveLength(5);
    expect(mail.html).not.toContain('<b>');
    expect(mail.html).toContain('href="https://app.example.com/?a=&quot;b&quot;"');
    expect(mail.text.split(hostile)).toHaveLength(4);
  });
});
