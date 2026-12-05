import type { Locale } from "@/config/regions/types";

export type EmailTemplate = "sign-in-code" | "order-receipt" | "account-deleted";

export interface EmailProvider {
  send(input: {
    to: string;
    template: EmailTemplate;
    locale: Locale;
    data: Record<string, string>;
  }): Promise<void>;
}
