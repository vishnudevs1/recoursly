/**
 * Logos that ship with the site, stored in public/logos/<slug>.png.
 *
 * They are used when an institution has no "Logo image link" set in /admin.
 * To add one: save a square PNG as public/logos/<slug>.png and add the slug here.
 * Logos are trademarks of their owners and are shown only to identify each company.
 */
const BUNDLED_LOGOS = new Set([
  "american-express",
  "apple-card",
  "bank-of-america",
  "barclays",
  "capital-one",
  "chase",
  "citi",
  "hdfc-bank",
  "hsbc-uk",
  "icici-bank",
  "ing",
  "klarna",
  "mastercard",
  "monzo",
  "n26",
  "paypal",
  "paytm",
  "revolut",
  "state-bank-of-india",
  "visa",
]);

/** The logo to show: the admin's link if there is one, otherwise the bundled file, otherwise none. */
export function logoFor(slug: string, logoUrl: string | null): string | null {
  return logoUrl ?? (BUNDLED_LOGOS.has(slug) ? `/logos/${slug}.png` : null);
}
