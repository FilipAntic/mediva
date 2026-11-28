import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

export function renderWithIntl(ui: React.ReactElement, locale: "sr" | "en" = "sr") {
  return render(<NextIntlClientProvider locale={locale} messages={locale === "sr" ? sr : en} timeZone="Europe/Belgrade">{ui}</NextIntlClientProvider>);
}
