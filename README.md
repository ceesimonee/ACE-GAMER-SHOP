# Ace Gamer Shop — SERN + Supabase

A customer storefront and admin console built with **Supabase, Express, React, and Node.js**. `specs.md` records the customer and admin behavior, following the structure of GitHub Spec Kit.

## What is included

- Drive selection, game search/filter/sort, capacity-aware selection, HV acknowledgement, add-ons, checkout, order code restore, and Messenger handoff.
- Admin sign-in through Supabase Auth plus a server-side email allowlist. Admin tools manage games, drives, add-ons, shipping, and order statuses. Orders can be filtered by month and exported to a monthly PDF with drive/add-on counts and order values. Catalog files use JSON import/export.
- The game catalog is stored separately in `public/catalog/games.json` so titles, sizes, tiers, categories, new-release flags, and image links can be edited without changing React components. Sign in to Admin → Games → **Import project list** to sync edits into Supabase. The game editor includes individual SteamGridDB cover search plus a bulk cover finder for the YouTube-thumbnail entries.
- Supabase schema with public read policies and private write access through the Express server.
- Optional Telegram order alert.

## Requirements and local setup

Use Node.js 20 or newer and npm.

1. Create a Supabase project. In **SQL Editor**, run `supabase/schema.sql`, then `supabase/migrations/001_reference_drive_pricing.sql`, `supabase/migrations/002_order_statuses.sql`, and `supabase/migrations/003_orders_month_index.sql`, then `supabase/migrations/004_order_facebook_profile.sql`. The price migration fills only zero-price drive rows with the prices visible on the public reference site; change them in Admin → Drives to your shop's approved prices.
2. In **Project Settings → API Keys**, copy the project URL, publishable key, and secret key. Put them in a copied `.env` file using `.env.example` as the guide. Set both the server `SUPABASE_URL`/`SUPABASE_ANON_KEY` and browser `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`. Set `SUPABASE_SECRET_KEY` to the server secret key and keep it private. The older `SUPABASE_SERVICE_ROLE_KEY` name is also supported.
3. In **Authentication → Users**, create an administrator user. Put its exact email in `ADMIN_EMAILS` in `.env`. Set the Auth site's local and deployed redirect URLs as appropriate.
4. Add the shop's Messenger URL and optional Telegram bot token/chat ID in `.env`.
5. Run `npm install`, then `npm run dev`. Open `http://localhost:5173`.

To build and serve the production client from Express, run `npm run build` then `npm start` (default `http://localhost:3001`). Deploy the Node server and static client together, set production environment variables, and set `CLIENT_ORIGIN` to the deployed origin.

### Vercel frontend + separate Express backend

Vercel's Vite deployment serves the React build, but it does not start this project's nested Express server automatically. Deploy the Express server as a Node web service (for example, on Render), then configure:

- On the backend service: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_EMAILS`, and `CLIENT_ORIGIN` set to the exact Vercel site origin (for example, `https://your-site.vercel.app`). Set Telegram variables only if alerts are enabled.
- On Vercel → Project Settings → Environment Variables: set `VITE_API_BASE_URL` to the backend's public HTTPS origin, without a trailing slash (for example, `https://your-api-service.onrender.com`). Add it to Production and Preview as needed, then redeploy so Vite rebuilds with it.
- Verify `https://your-api-service.onrender.com/api/health` returns JSON and the Vercel site loads its catalog.

Keep `SUPABASE_SECRET_KEY` only on the backend. Never add it to a `VITE_*` variable.

## Supabase setup checklist

- Run the SQL once; it creates `games`, `drive_tiers`, `addons`, `shipping_methods`, `orders`, and `order_items`, plus starter drive tiers, add-ons, and shipping methods.
- Storage is optional for this starter. Add cover art URLs directly to game records. If you later enable Supabase Storage, create a `game-covers` bucket and define upload policies for administrators before enabling uploads.
- Create admin identities in Supabase Auth and allowlist their emails in the Node server environment. Never expose the secret/service-role key in a browser variable.
- For production, set allowed origins, configure Auth email/password policy, and use HTTPS.

## Payments and orders

Checkout records the customer's selected payment method (GCash, Maya, bank transfer, or COD), an optional Facebook profile link, and submits an order request. It does not charge a card or wallet. The shop confirms the amount, payment instructions, and delivery with the customer through Messenger. Do not describe an order as paid until the shop confirms it. The admin console can move requests through pending, confirmed, paid, shipped, completed, and cancelled.

Admin order details include a customer-provided Facebook profile link when supplied. Monthly PDF reports include the customer name, contact number, delivery address, item counts, preferred payment, status, and order total. Keep downloaded reports in the shop's private records.

The app does not reserve add-on inventory or book couriers. Staff must confirm availability and shipping manually. Telegram alerts are optional and include the customer's order details, so only configure a bot/chat controlled by the shop.

## API overview

- `GET /api/store` — public catalog/configuration data
- `POST /api/orders` — validate and submit an order
- `POST /api/orders/restore` — restore a build by order code
- `GET|POST|PATCH|DELETE /api/admin/...` — allowlisted admin catalog/configuration operations
- `PATCH /api/admin/orders/:id/status` — allowlisted order status updates
- `POST /api/admin/covers/bulk-suggest` — scan a small batch of games for exact portrait-cover matches
- `POST /api/admin/covers/apply` — save admin-approved SteamGridDB cover URLs

The included drive prices are copied from the public reference as starter values; verify them before accepting real orders. Add-on prices and shipping methods should also be verified in Admin. The starter does not charge customers, reserve inventory, or book couriers. The shop logo is the image supplied for this project. The bundled catalog starts with linked video thumbnails. Use Admin → Games → **Bulk cover finder** to preview SteamGridDB portrait-cover matches and save approved URLs to Supabase.

## Editing the games catalog

Edit `public/catalog/games.json`. Each item has `name`, `size_gb`, `category`, `tier`, `is_new`, `is_hv`, and `image_url`. Tiers in this file use `low`, `mid`, or `high`. The importer maps those to the database's existing tier values. Game pictures currently use thumbnails from the gameplay videos linked on the Ace Gamer Shop page. Replace an `image_url` with a shop-owned/authorized cover image URL whenever you prefer.

The file contains 731 unique catalog entries parsed from the supplied PC games page, including its low/mid/high ratings, sizes, and new-release section. Some genre categories are initial name-based groupings; adjust them in this file as needed. Re-importing the list updates matching game names and adds new ones; it does not remove games that you deleted from the JSON. Delete old rows from Admin → Games when you want them removed from the live Supabase catalog.

