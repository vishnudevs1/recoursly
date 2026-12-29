-- Recoursly seed data: 20 well-known institutions across the US, UK, EU and India.
--
-- IMPORTANT: this file contains NO policy facts. Every policy starts as
-- "unclear" and verified = false. Fill in the real terms yourself from each
-- institution's published terms in the admin page (/admin).
--
-- Safe to run more than once: existing rows are left untouched.

insert into public.institutions (slug, name, type, country, website)
values
  ('chase', 'Chase', 'bank', 'US', 'https://www.chase.com'),
  ('bank-of-america', 'Bank of America', 'bank', 'US', 'https://www.bankofamerica.com'),
  ('citi', 'Citi', 'bank', 'US', 'https://www.citi.com'),
  ('capital-one', 'Capital One', 'bank', 'US', 'https://www.capitalone.com'),
  ('american-express', 'American Express', 'card_network', 'US', 'https://www.americanexpress.com'),
  ('visa', 'Visa', 'card_network', 'US', 'https://www.visa.com'),
  ('mastercard', 'Mastercard', 'card_network', 'US', 'https://www.mastercard.com'),
  ('apple-card', 'Apple Card', 'card', 'US', 'https://www.apple.com/apple-card/'),
  ('paypal', 'PayPal', 'wallet', 'US', 'https://www.paypal.com'),
  ('barclays', 'Barclays', 'bank', 'GB', 'https://www.barclays.co.uk'),
  ('hsbc-uk', 'HSBC UK', 'bank', 'GB', 'https://www.hsbc.co.uk'),
  ('monzo', 'Monzo', 'bank', 'GB', 'https://monzo.com'),
  ('revolut', 'Revolut', 'bank', 'GB', 'https://www.revolut.com'),
  ('n26', 'N26', 'bank', 'DE', 'https://n26.com'),
  ('ing', 'ING', 'bank', 'NL', 'https://www.ing.com'),
  ('klarna', 'Klarna', 'bnpl', 'SE', 'https://www.klarna.com'),
  ('hdfc-bank', 'HDFC Bank', 'bank', 'IN', 'https://www.hdfc.bank.in'),
  ('icici-bank', 'ICICI Bank', 'bank', 'IN', 'https://www.icici.bank.in'),
  ('state-bank-of-india', 'State Bank of India', 'bank', 'IN', 'https://sbi.bank.in'),
  ('paytm', 'Paytm', 'wallet', 'IN', 'https://paytm.com')
on conflict (slug) do nothing;

insert into public.policies (institution_id)
select id from public.institutions
on conflict (institution_id) do nothing;
