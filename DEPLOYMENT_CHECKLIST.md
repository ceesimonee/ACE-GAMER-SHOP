# Deployment checklist

## Supabase

1. In Supabase SQL Editor, run `supabase/schema.sql`.
2. Review the drive prices in `supabase/migrations/001_reference_drive_pricing.sql`, then run it. Values are copied from the reference site and should be confirmed as Ace Gamer Shop's prices. The migration only updates rows still priced at zero.
3. Run `supabase/migrations/002_order_statuses.sql` to normalize existing `new` orders to `pending`.
4. Run `supabase/migrations/003_orders_month_index.sql` for fast monthly order lookups.
5. Run `supabase/migrations/004_order_facebook_profile.sql` to store the optional buyer Facebook profile link on orders.
6. In Authentication → Users, create the shop administrator account. Set that exact email in the server's `ADMIN_EMAILS` variable.


## Server environment

Copy `.env.example` to `.env` and set:

- `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` from the project's API settings.
- `ADMIN_EMAILS` to the real admin user's email.
- `STEAMGRIDDB_API_KEY` to a key generated under your SteamGridDB profile preferences. This key is server-only and enables the Admin game editor's cover search.
- `CLIENT_ORIGIN` to the deployed HTTPS domain.
- `FACEBOOK_MESSENGER_URL` to the shop's official contact destination.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` only if order alerts are wanted.

Keep the Supabase secret key server-only. It must not be assigned to a `VITE_*` variable or committed in the ZIP. Rotate any secret key that was shared in screenshots or chats.

## Vercel frontend with a separate backend

The Vercel Vite deployment serves the frontend; it does not automatically run this project's Express server. Deploy the project as a Node web service (for example, on Render): use `npm ci && npm run build` as the build command and `npm start` as the start command. Set the backend environment variables above, including `CLIENT_ORIGIN` as the exact Vercel origin. In Vercel project environment variables, set `VITE_API_BASE_URL` to the backend's public HTTPS origin, with no trailing slash, then redeploy. Confirm the backend `/api/health` endpoint responds before checking the catalog in the browser.

## Build and smoke check

From the project root, run:

```powershell
npm ci
npm run build
npm start
```

Confirm `/api/health` reports `configured: true`, the catalog and drive prices load, the admin account can access the order list, and a test order is handled only after the shop has verified its prices, shipping, and Messenger URL. The checkout records a preferred payment method but does not collect payment; staff confirm payment manually. Do not mark an order paid until funds are verified.

## Remaining shop configuration

- Review add-on prices, stock, and shipping methods in Admin.
- Confirm the Facebook destination and each payment method's instructions with the shop. The page does not integrate a payment gateway.
- Check that `CLIENT_ORIGIN` and Supabase Auth's Site URL / redirect URLs match the production domain.
- Review cover search matches before saving each game's artwork; similarly named editions can have different covers. Check SteamGridDB's current terms and image rights for commercial use before publishing artwork.


## Bulk game cover workflow

After the backend is deployed with `STEAMGRIDDB_API_KEY`:

1. Sign in to Admin and open the **Games** tab.
2. Choose **Bulk cover finder**, then **Scan catalog**. It processes the games that still use YouTube thumbnails in resumable batches.
3. Exact title matches are preselected. Alias matches (for example, catalog shorthand such as `GTA 5 LEGACY`) are shown separately and are **not** preselected; inspect the game edition before selecting one.
4. Choose **Save selected** to write approved image URLs to Supabase. The bulk endpoint accepts only HTTPS SteamGridDB image hosts and does not replace existing non-YouTube artwork.
5. Choose **Export JSON** in Admin if you also need a downloaded catalog JSON with the saved Supabase image URLs. The source file in `public/catalog/games.json` is not modified by a production Admin save.

The scan uses portrait artwork filtered to 600×900 static grids. No automatic matching can guarantee every edition is correct; unmatched titles remain unchanged and can still be searched one at a time in the game editor. Confirm image-use rights before publishing artwork on a commercial storefront.

## Landscape artwork for Featured / Random Picks

1. In Supabase SQL Editor, run `supabase/migrations/20261227_add_landscape_game_art.sql` to add `games.landscape_image_url`.
2. Replace the files from the landscape-art update ZIP in the project, keeping their folder paths.
3. Keep `STEAMGRIDDB_API_KEY` in the local backend `.env` file (never in the Vite client).
4. Restart the local app with `npm run dev` and sign in to Admin → Games.
5. Open **Bulk landscape finder**, scan the catalog, review the suggested wide artwork, and save the selected exact matches. The scan can be resumed if SteamGridDB rate-limits or the connection stops.
6. Games with saved landscape art use it in Featured / Random Picks. Portrait `image_url` remains unchanged for the Game List and build thumbnails. Titles without a confirmed landscape match continue to fall back to their existing image until manually reviewed.
