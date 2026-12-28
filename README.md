# GLOWORA — Luxury Beauty & Cosmetics E-Commerce

## Live site

https://prernaingale501-bit.github.io/glowerora/

## Quick Start
Run the app locally with Node.js:

```bash
npm install
npm run dev
```

Vite prints a local URL (usually `http://localhost:5173`). Create a production build with `npm run build`.

## Included Features
- **Brand Palette**: Primary `#6D3155`, Secondary `#F6EAF0`, Accent `#D6A6B7`, Background `#FFFDFC`, Text `#252025`
- **State Management**: Redux Toolkit-style store (`configureStore`, `createSlice`, `createAsyncThunk`, `Provider`, `useSelector`, `useDispatch`) with 11 slices and `localStorage` persistence
- **13 Categories & Full Filtering**: Brand, price range, skin concern, skin type, key ingredient, rating, discounts, sorting, search suggestions, and grid/list toggle
- **10 Interactive Beauty Studio Tools**: Beauty Finder Quiz, AM/PM Skin Routine Builder, Skin Concern Discovery, Ingredient Explorer, Shade Finder, Bundle Builder, Gift Finder, Product Comparison, Before & After Gallery, and Personalised Picks
- **Shopping, Checkout & Account**: Cart drawer & page, promo codes (`GLOW20`, `LUXE15`, `WELCOME10`), mock checkout, order tracking simulation, saved addresses, and returns
- **Admin Console & Vendor Portal**: Analytics charts, product/brand/category/inventory/coupon/banner management, and vendor approval workflows

## Deploy on Vercel

The project is configured for Vercel in `vercel.json`. The Vercel build uses `npm run build` and serves the `dist` directory. Vite selects the domain root on Vercel while retaining the `/glowerora/` base path for GitHub Pages.

1. Import `prernaingale501-bit/glowerora` into Vercel and set the production branch to `main`.
2. In the project's Environment Variables, add `VITE_API_URL` using the API origin configured for this app. Add it to Production and Preview, then redeploy.
3. Assign a Vercel domain to the project.

Vercel's Git integration deploys every push to `main` to production and creates preview deployments for other branches. No separate GitHub Actions deployment workflow is needed.
