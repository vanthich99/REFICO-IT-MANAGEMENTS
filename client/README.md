# IT Helpdesk demo

This Vite app can run on Vercel without a separate API or database. The demo login is:

- Email: `admin@helpdesk.local`
- Password: `admin123`

Tickets are stored in the browser's local storage. They are not shared between browsers or devices and are cleared if the browser's site data is removed. This demo authentication is not suitable for real or sensitive support requests.

## Run locally

From the repository root, install dependencies with `npm install`, then start the frontend with `npm run dev --workspace client`.

## Deploy on Vercel

Import the repository and set the Root Directory to `client`. Vercel builds the Vite app from that directory; no API URL or database configuration is needed for this demo.
