type EventParameters = Record<string, string>;
type Gtag = (command: "event", name: string, parameters: EventParameters) => void;

export type WebsiteEvent = "form_preview" | "form_download" | "demo_click" | "signup_click";

/**
 * Sends an event to Google Analytics. Without the visitor's consent gtag is never loaded and nothing happens;
 * after consent is withdrawn Google's opt-out switch drops the event (see components/analytics/google-analytics.tsx).
 */
export function trackEvent(name: WebsiteEvent, parameters: EventParameters): void {
  (window as unknown as { gtag?: Gtag }).gtag?.("event", name, parameters);
}
