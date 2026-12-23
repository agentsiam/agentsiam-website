/**
 * The one way this site tells Google Analytics that something happened.
 *
 * Until this existed the property collected page views and nothing else, so GA4 could say
 * how many people read the property page and never that one of them asked to book it.
 * "Generate leads" is one of the two objectives the property was created with, and an
 * objective with no event behind it reports nothing.
 *
 * Three rules hold this down, and the first is the one that matters.
 *
 * **Nothing personal goes to Google, ever.** Not a name, not an email address, not a phone
 * number or a LINE handle, not a message, not a booking reference, not a date of stay.
 * Not hashed, not truncated, not "just the domain of the email". The privacy policy tells
 * a visitor that Google Analytics receives the pages they view, how they arrived, their
 * device and browser, and an approximate location. Sending anything else makes that
 * sentence false, and the policy is the promise, not this file. Today these calls carry an
 * event name and no parameters at all, which is the cheapest way to keep that true.
 *
 * **A missing gtag is the normal state, not an error.** It means the visitor declined, or
 * is in Europe and has not answered, or `NEXT_PUBLIC_GA_MEASUREMENT_ID` is unset, which is
 * every local and preview environment. So this is a silent no-op rather than a throw or a
 * console warning: a guest finishing a booking must never see a failure from the analytics
 * layer, and a declined visitor must not be measured by the back door.
 *
 * **Client components only.** `window` does not exist on the server, and an event fired
 * while rendering would be counted once per render rather than once per thing that
 * happened. Fire from the effect or the handler that owns the outcome.
 *
 * Which events exist is deliberately short. Each one is a thing Paul would act on:
 *
 * | Event                 | Fires when                                                |
 * |-----------------------|-----------------------------------------------------------|
 * | `contact_form_sent`   | the owner enquiry form reached /api/contact and was accepted |
 * | `stay_request_sent`   | a guest stay request reached /api/stay-request and was accepted |
 * | `booking_requested`   | a guest sent a booking request, the path where no money moves |
 * | `booking_paid`        | a stay was paid for and confirmed                          |
 * | `booking_unconfirmed` | a redirect payment came back and we cannot tell what happened |
 * | `home_nights_click`   | a homepage visitor chose "A few nights" in the hero        |
 * | `home_month_click`    | a homepage visitor chose "A month or more" in the hero     |
 * | `home_find_click`     | a homepage visitor chose "Find me a home", in the hero or the find block |
 * | `home_bar_dates_click`| "Check dates" on the homepage's mobile bar                 |
 * | `home_bar_find_click` | "Find me a home" on the homepage's mobile bar              |
 * | `home_monthly_houses_click` | "See monthly houses" in the homepage's long-stay block |
 * | `newsletter_subscribed` | an address reached /api/subscribe from either editorial hub |
 * | `stay_request_started` | a renter first focused anything in the stay request form   |
 * | `stay_request_step_2` | a renter reached the stay request's second screen, the house |
 * | `stay_request_step_3` | a renter reached its third screen, how we reach them       |
 * | `contact_choose_guest` | on /contact, a visitor said they are looking for a place to stay |
 * | `contact_choose_owner` | on /contact, a visitor said they own a property            |
 * | `contact_form_started` | an owner first focused anything in the owner enquiry form |
 * | `contact_form_step_2` | an owner reached the enquiry's second screen, how it runs today |
 * | `contact_form_step_3` | an owner reached its third screen, their contact details   |
 * | `review_started`      | a guest first focused anything in the review form          |
 * | `review_sent`         | a review reached /api/review and was accepted              |
 *
 * The six form-progress events exist so the multi-screen forms can be judged on where
 * people stop rather than on taste. Like the clicks, they are interest, not leads.
 *
 * The five homepage clicks exist to test the 06/11/2026 layout: which way in guests choose,
 * and whether the mobile bar earns its place. A click is interest, not a lead; the form
 * events above remain the conversions.
 *
 * The last one is not a success. It is here because that outcome is otherwise invisible:
 * it looks like an abandoned booking in the reports and like silence in the inbox, and if
 * it ever stops being rare we need to see it.
 *
 * These are custom names rather than GA4's recommended `generate_lead` and `purchase`,
 * because both of those are defined around a value and a currency and this site sends
 * neither. A recommended name on a payload that does not match it buys nothing and
 * misleads whoever reads the reports next.
 *
 * None of these count as a key event until they are marked as one in the GA4 property,
 * under Admin, Events. That is a setting in Google's admin, not a line of code here.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export type AnalyticsEvent =
  | "contact_form_sent"
  | "stay_request_sent"
  | "booking_requested"
  | "booking_paid"
  | "booking_unconfirmed"
  | "home_nights_click"
  | "home_month_click"
  | "home_find_click"
  | "home_bar_dates_click"
  | "home_bar_find_click"
  | "home_monthly_houses_click"
  | "newsletter_subscribed"
  | "stay_request_started"
  | "stay_request_step_2"
  | "stay_request_step_3"
  | "contact_choose_guest"
  | "contact_choose_owner"
  | "contact_form_started"
  | "contact_form_step_2"
  | "contact_form_step_3"
  | "review_started"
  | "review_sent";

export function trackEvent(event: AnalyticsEvent): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", event);
}
