# WebNova progress

## Phase 2: Local Excel billing

### Implemented
- Added ExcelJS and JSZip in the server package. The service resolves `Temprovary_Database.xlsx` from the project root, validates the four expected sheets and headers, reads product rows, and preserves existing workbook content when saving orders.
- Added `GET /api/local-products` and `POST /api/local-orders`. The backend checks customer data, phone format, product IDs, quantities, and payment method; computes totals from workbook products; assigns unique order IDs; and stores a request ID with each order for retry safety.
- Added a serialized write queue and temp-file/rename save. ExcelJS’s absolute table relationship paths are normalized in memory to allow it to read the existing workbook.
- Connected the existing billing UI to the APIs. Product cards remain glass styled, quantity controls remain, and success appears only after the backend confirms the workbook write.
- Card and UPI are explicitly demo records (`Demo Paid`); Cash is recorded as `Pay on Delivery`. No payment provider is connected.
- MongoDB and Cloudinary source remains present. MongoDB is disabled by default for this phase and can only start when `ENABLE_MONGODB=true`.
- Added the local workbook to `.gitignore` so order/customer data is not committed.

### Validation
- Existing workbook inspected: exactly four expected sheets and their required headers.
- Existing workbook read returned an empty product list; no product rows were present to overwrite or display.
- Isolated workbook copy: product retrieval, backend price calculation, Card demo status, Cash status, saved order, duplicate retry, invalid phone/quantity/product ID, and two concurrent order submissions passed.
- Client `npm run build` passed.
- Server JavaScript syntax checks passed.
- API test writes used a temporary workbook copy under the workspace; the project workbook was not changed by tests.

### Not tested
- Browser-driven UI interaction and rendering.
- Saving an order into the user's original workbook. This was deliberately tested on a copy to preserve real workbook data.
- Real card or UPI payments; those are not implemented.
- MongoDB Atlas and Cloudinary; both remain disabled/not used for this phase.

### Dependency note
- `npm install exceljs` reported 5 dependency vulnerabilities (1 moderate, 2 high, 2 critical). No force audit fix was run.
## Follow-up: readable Excel Items column

- New `Placed_Order.Items` cells store only product names, joined with `, `.
- The existing Quantity and Price cells are unchanged.
- Duplicate-request protection remains: new request IDs are stored as an invisible note on the OrderId cell; existing JSON-based rows are still recognized.
- Tested on a temporary workbook copy with two products: Items was exactly `Premium Rice 5Kg, Sugar 1kg`, Quantity remained 3, Price remained 1145, and a retry returned the same order ID without adding another row.
- The original workbook was not modified.

## Phase 3: Responsive catalogue and Excel order history

### Implemented
- Kept the existing `main.jsx` billing and checkout flow. Billing now shows up to four workbook products and links to a complete catalogue with product ID, name, product price, MRP, offer price, search, and record count.
- Added Billing, Products, and Orders navigation. At 500px and below, the sidebar becomes a slide-in drawer with an overlay, close button, and body scroll lock.
- Added a reusable CSS hexagon trace transition for navigation among Billing, Products, and Orders, with a configurable 5.5-second default and cleaned-up timers.
- Added `GET /api/local-orders`. It reads visible cells from `Placed_Order`, converts dates and numeric values, skips empty rows, and returns only the ten approved columns. Legacy JSON Items values are reduced to product names. Cell notes and request IDs are not returned.
- Added a searchable Orders page with a desktop table, mobile order cards, total order count, payment status, and an empty state.

### Validation
- Client production build passed (`npm run build`). Backend JavaScript syntax checks and `git diff --check` passed.
- Browser layouts were checked at 1440, 1024, 768, 500, 450, 390, and 360px. The desktop sidebar remained visible above 500px; the mobile drawer opened, closed by X and overlay, and closed after navigation. Catalogue cards, order cards, and the transition fit the mobile viewport.
- Load More Products opened the catalogue. The catalogue displayed all four current workbook products; searching reduced the results correctly while the total stayed four.
- The Orders page loaded saved workbook rows. A temporary workbook copy verified `GET /api/local-orders` returns the expected public fields without request metadata; the same endpoint returned an empty array for a header-only order sheet.
- On a temporary workbook copy, order creation, readable Items, date conversion, and duplicate-request retry were verified. A retry returned the same order and added no duplicate row.
- The original `Temprovary_Database.xlsx` and `.env` were not modified.

### Not tested
- The current workbook has four products, so the catalogue was not exercised with more than four products.
- Browser rendering of the empty Orders state was not separately exercised; the endpoint's header-only empty response was verified and the page renders the required empty-state text for an empty array.

## Phase 4: Product ordering, order feedback, and scrolling

### Implemented
- Added per-product quantity controls with a minimum of one to every Products catalogue card. “Add to Bill” adds that chosen count to the existing billing cart and shows the quantity already in the bill.
- Added the three user-provided rows to the existing `Product_Details` worksheet, preserving its five-column structure and existing products: P005 KitKat (15, 20, 10), P006 Maggy (25, 30, 15), and P007 Pen (15, 20, 10). No new worksheet was created.
- Reused the hexagon loader during the async order save and show notifications only after the API responds. Errors clear loading and show the backend error. Payment controls and navigation are blocked while the save is running.
- Card and UPI remain demo selections. The app states that no payment was processed and new Excel rows use `Demo Only - Not Processed`; Cash remains `Pay on Delivery`.
- Made the main content and sidebar independently vertically scrollable within the viewport, with horizontal overflow clipped. Existing mobile drawer behavior remains in place.

### Validation
- Temporary workbook copy: appended the three exact product records, read back all values, rejected a duplicate product append, saved a test UPI order with `Demo Only - Not Processed`, and verified duplicate-request retry returns the same Order ID and adds only one row. The temporary file was removed after the check.
- Project workbook: appended the three requested rows after the temporary-copy test; the workbook service returned seven products and the running Products page showed all seven through the existing API.
- Browser: verified independent product quantities, minimum quantity of one, Add to Bill quantity totals, and mobile drawer open/close at 500px. A desktop browser view showed the catalogue’s main panel scrolling vertically.
- Client production build, server JavaScript syntax checks, and `git diff --check` passed.
- No order was submitted from the browser against the project workbook. Order persistence and duplicate retry were tested on the temporary copy.

### Not tested
- Exact browser viewport checks at 1440, 1024, 768, 450, 390, and 360px were not individually run. Browser inspection covered the available desktop window and a 500px-wide window; CSS uses responsive layout rules for the remaining widths.
- Loading/error notification timing was validated by code review and build, not by submitting UI orders. Card/UPI provider processing is not available; the UI clearly labels those choices as demo-only.
- Forced sidebar overflow with unusually long navigation content was not separately simulated; the sidebar has independent `overflow-y: auto` styling.

## Phase 5: Product navigation, order journey, and quantity limits

### Implemented
- Added `Move to Billing Page` beside product search. It requires a product to be added to the bill, then shows the existing loading animation before moving to Billing. Cart quantities and customer/payment state remain in the app while navigating.
- Added the 10-unit per-product maximum to Products, Billing controls, repeated additions to the cart, and the order API. The minimum for a selected cart item stays at one. At 10, plus is disabled and a max label is shown.
- Added backend quantity validation for individual and repeated product rows, with clear 400-level messages for values above the limit.
- Reused the existing 5.5-second transition for Billing → Customer, Customer → Payment, and other app navigation. Full-screen transitions and order submission lock background scrolling and clean up their timers.
- After the backend confirms an order save, the app displays `Your order placed!`, then transitions to Orders. The Orders view fetches from Excel and puts the most recently appended order first.

### Validation
- Temporary workbook copy: quantity 10 saved; 11 was rejected; repeated rows totaling 11 for one product were rejected; a duplicate request returned the same Order ID with one saved row. The temporary file was removed.
- Browser: verified the product search field remains, the new navigation button is present, quantities can reach 10 and the plus control disables, and the selected quantity and calculated total carry into Billing. Billing decreases to one and disables minus there.
- Browser: verified the loading transition to Customer Details, native required-field validation, entry of temporary local-only test details, and the transition to Payment. Card selection remained explicitly demo-only. No browser order was submitted and no test customer data was sent to the backend.
- Client production build, backend syntax checks, and `git diff --check` passed.

### Not tested
- The exact requested viewport widths (1440, 1024, 768, 500, 450, 390, and 360px) were not individually checked during Phase 5.
- A successful or failed order was not submitted through the browser, to avoid writing test orders into the project workbook. Backend save/retry and max-limit cases used a temporary copy; automatic success-to-Orders behavior is covered by the existing Excel order API and was checked in code.
- Card/UPI provider processing is not implemented; they remain demo-only.
