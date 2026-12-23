# WebNova

## Setup
1. Install Node.js 22 or newer.
2. MongoDB Atlas: create a free cluster and a database user, allow your IP under Network Access, then copy the Node.js connection string.
3. Cloudinary: create a free account and copy the cloud name, API key and API secret.
4. In `server`, copy `.env.example` to `.env` and fill it in. Never share or commit `.env`.

## Run (two terminals)
    cd server && npm install && npm run dev
    cd client && npm install && npm run dev

In PowerShell 5, run the three commands one per line instead of using &&.
Open http://localhost:5173 and log in with ADMIN_EMAIL / ADMIN_PASSWORD to add products.

## Not yet built
Razorpay (card/UPI), invoices and counter billing, GST, delivery charges, WhatsApp receipts,
dashboard charts, customer management, stock audit log, product detail and other info pages.
