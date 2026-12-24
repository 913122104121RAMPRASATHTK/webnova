# WebNova

## Local Excel billing

The current billing screen reads products from `Temprovary_Database.xlsx` in this project root. The workbook is a local temporary database and is ignored by Git because it can contain customer and order information.

Keep the four worksheets and headers in place:

- `Product_Details`: `ProductId`, `ProductName`, `ProductPrice`, `ProductMRP`, `OfferPrice`
- `Signup_Info`: `UserId`, `Owner_Name`, `Address`, `Phone_No`, `CreatedAt`
- `Login_Status`: `UserId`, `Login_Status`, `Last_Login`, `Logout_Time`
- `Placed_Order`: `OrderId`, `Owner_Name`, `Address`, `Phone_No`, `Items`, `Price`, `Quantity`, `Payment_Status`, `Payment_Method`, `Order_Date`

Add products in Excel. A blank or zero `OfferPrice` uses `ProductPrice` as the selling price. The backend calculates all order totals from this sheet.

## Run locally

Use two PowerShell terminals:

```powershell
cd C:\Users\tkram\OneDrive\Documents\webnova\server
npm install
npm run dev
```

```powershell
cd C:\Users\tkram\OneDrive\Documents\webnova\client
npm install
npm run dev
```

Open `http://localhost:5173`. The API runs on port 5000. MongoDB is disabled by default, so the local Excel billing API can run without Atlas. The existing MongoDB routes remain available only when `ENABLE_MONGODB=true` and the required server environment values are configured.

Card and UPI entries are demo records only. No money is transferred. Cash orders are recorded as `Pay on Delivery`.

See `PROGRESS.md` for validation results and limits.