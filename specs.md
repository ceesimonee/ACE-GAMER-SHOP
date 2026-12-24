# Ace Gamer Shop Website Specification

> Prepared using the user-centered specification structure of [GitHub Spec Kit](https://github.com/github/spec-kit). This document captures observable behavior and acceptance criteria; implementation choices are recorded in the README.

## Purpose

Ace Gamer Shop needs a responsive storefront where customers choose a drive, assemble a game library within its usable capacity, add accessories, and send a complete order request to the shop. Authorized staff need to maintain the catalog, drive tiers, add-ons, shipping methods, and order statuses.

## Users and priorities

- **Customer:** quickly find compatible games, keep a build within capacity, and submit a clear order.
- **Shop administrator:** maintain accurate product and delivery information and receive order notifications.
- **Primary success:** a customer can submit a valid order with an accurate game list, selected drive, and add-ons.

## User stories and acceptance criteria

### US1 — Choose a drive before browsing (P1)

As a customer, I choose a drive tier before selecting games so the available capacity is clear.

- Given no drive has been selected, the drive chooser is modal and cannot be dismissed.
- When I choose a configured drive, the catalog becomes available and the usable capacity is shown.
- The build panel allows changing drive tiers; titles that no longer fit are removed with a clear notice.

### US2 — Find and select games (P1)

As a customer, I search, filter, sort, and select games that fit my drive.

- Search matches game names and tags; filters cover category, hardware tier, new releases, and HV games.
- Catalog cards show game title, size, tier, and new-release status.
- Game catalog content is editable as a separate JSON data file and can be synchronized to Supabase from the admin dashboard.
- Source-page low/mid/high hardware labels are presented as Low/Mid/High storefront filters.
- A selection that would exceed the chosen drive is rejected with a clear message.
- Select All fills only available capacity; Clear All removes all selected games.
- HV content requires acknowledgement of the Windows 11, BIOS, and dedicated-GPU requirements before browsing/selecting.

### US3 — Review a build and accessories (P1)

As a customer, I review selected games and add-ons with current pricing and stock.

- The build panel shows used and usable GB, a capacity bar, game count, and removable game rows.
- Add-ons have quantity controls; controller quantity cannot exceed available stock.
- Drive, add-on, and item prices are reflected in the order total.

### US4 — Submit and restore an order (P1)

As a customer, I provide delivery details and receive a retrievable order code.

- Name, phone, full address, barangay, shipping method, and payment method are required; landmark is optional.
- Successful submission creates an order and its line items, returns a unique code, and presents copyable order details and a Messenger link.
- Checkout records a preferred payment method; it does not charge a card or wallet. The shop confirms payment instructions and delivery with the customer.
- A drive without a configured non-zero price cannot be ordered.
- Entering an order code restores its drive and game selection without exposing the saved customer's address or phone number.
- If Telegram credentials are configured, the server sends an order alert.

### US5 — Maintain the shop (P1)

As an authorized administrator, I manage store data from a protected dashboard.

- Admin sign-in uses Supabase Auth; only configured administrator email addresses can access write endpoints.
- Admin can create, edit, and delete games, manage drives and add-on pricing/stock, and enable or disable shipping methods.
- Admin can review orders and move them through pending, confirmed, paid, shipped, completed, and cancelled.
- Admin can filter orders by Philippine calendar month and download a PDF with order values, drive variant counts, add-on quantities and values, and order status totals. Cancelled orders are listed and reported separately, and are excluded from non-cancelled inventory totals.
- Admin can import catalog JSON and export a JSON backup.
- Public visitors can read enabled catalog and configuration data but cannot write to it.

## Functional requirements

- **FR1:** Store catalog, drive, add-on, shipping, and order data in Supabase Postgres.
- **FR2:** Keep Supabase service credentials and Telegram credentials server-side.
- **FR3:** Validate submitted identifiers, quantities, required fields, game capacity, enabled shipping, and current add-on stock on the server.
- **FR4:** Generate collision-resistant `AGS-XXXXXX` order codes and enforce unique database storage.
- **FR5:** Provide a usable layout at mobile and desktop widths with the requested carbon, red, gold, and cyan theme.
- **FR6:** Provide empty/loading/error states when Supabase is not configured or a request fails.

## Non-functional requirements

- Use React for the storefront, Express/Node for the API, and Supabase for database and authentication.
- Use accessible labels, keyboard-operable controls, visible focus states, and semantic forms.
- Apply server-side request size limits, security headers, CORS origin restriction, and rate limiting to order submission and code lookup.
- The shop logo is the image supplied for this project. Game thumbnails link to images referenced by the supplied game list; replace them with shop-authorized cover images when available.
- Page and feature UI is split across `features/`, reusable controls across `components/`, and shared catalog/API/auth code across `lib/`.

## Out of scope for this starter

- Online payment processing, courier label generation, stock reservation, customer accounts, automated shipping quotes, and actual downloadable game delivery.
- Push notifications to a browser. Telegram alerts are supported when configured.

## Success criteria

- A new Supabase project can be initialized by applying the provided SQL and environment variables.
- Customers can browse a seeded catalog, create a capacity-valid order, and restore the saved drive/game build by order code.
- An authorized administrator can sign in and maintain core store records.
- `npm run build` produces the client bundle and `npm start` serves the API and built site.

## Assumptions to confirm before launch

- Final Facebook Messenger page URL, payment labels/instructions, prices, catalog, and business contact details are supplied by the shop.
- Supabase Auth administrator accounts are created by the project owner.
- Shipping fees are not calculated by this starter; the listed method is captured with an order.
