export const MAIL_PROVIDER = Symbol('MAIL_PROVIDER');

export interface MailMessage {
  /** One plain address, without a display name. */
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Implement this and change the binding in MailModule to deliver mail another way. */
export interface MailProvider {
  /** Resolves once the message is handed over, and rejects when that fails. */
  send(message: MailMessage): Promise<void>;
}
