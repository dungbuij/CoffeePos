// Single source of truth for CoffeePOS test scenarios and test cases.
// Automated tests carry the TC ID in their name; tools/build-reports.mjs maps real results back here.

export const SCENARIOS = [
  { id: "TS-AUTH-01", module: "Authentication", title: "Staff signs in, keeps a session and signs out", risk: "High" },
  { id: "TS-SEC-01", module: "Role & Permission", title: "Each role can only reach its own screens and endpoints", risk: "Critical" },
  { id: "TS-SEC-02", module: "Security", title: "Input is treated as data (SQL injection, XSS, open redirect)", risk: "High" },
  { id: "TS-PRD-01", module: "Product Management", title: "Admin creates and edits menu items", risk: "High" },
  { id: "TS-PRD-02", module: "Product Pricing", title: "Price changes are audited and only affect new orders", risk: "Critical" },
  { id: "TS-CART-01", module: "Order (Cart UI)", title: "Cashier builds an order: add, remove, size, channel", risk: "High" },
  { id: "TS-CART-02", module: "Order (Cart UI)", title: "Quantity rules are enforced before payment", risk: "Critical" },
  { id: "TS-ORD-01", module: "Order API", title: "Server computes every price and total from the database", risk: "Critical" },
  { id: "TS-ORD-02", module: "Order API", title: "Invalid orders are rejected without side effects", risk: "Critical" },
  { id: "TS-ORD-03", module: "Order API", title: "Order numbering under concurrency and repeated requests", risk: "Critical" },
  { id: "TS-PAY-01", module: "Checkout & Invoice", title: "Checkout produces a correct, printable invoice", risk: "Critical" },
  { id: "TS-PAY-02", module: "Checkout & Invoice", title: "Checkout edge cases: double click, sold out, price change, expired session", risk: "Critical" },
  { id: "TS-HIS-01", module: "Order History", title: "Manager browses, filters, searches and exports orders", risk: "Medium" },
  { id: "TS-RPT-01", module: "Reports", title: "Revenue figures match transaction records", risk: "Critical" },
  { id: "TS-BAR-01", module: "Bar Queue", title: "Barista sees new orders and marks them done / undo", risk: "Medium" },
  { id: "TS-DB-01", module: "Database Integrity", title: "Stored orders, items, prices and users are consistent", risk: "Critical" },
  { id: "TS-UI-01", module: "General UI", title: "No console errors; usable on tablet width", risk: "Low" },
];

const API = "API (Postman/Newman)";
const APIP = "API (Playwright)";
const UI = "UI (Playwright)";
const DB = "DB (SQL)";

const tc = (id, scenario, title, o) => ({ id, scenario, title, ...o });

export const TEST_CASES = [
  // ---------- Authentication ----------
  tc("TC-AUTH-001", "TS-AUTH-01", "Login with valid credentials for every role", {
    type: "Positive", priority: "Critical", method: API,
    pre: "Seeded users exist and are active", data: "an.admin, hoa.ql, lan.tn, minh.pc / demo password",
    steps: ["POST /api/auth/login with each user"],
    expected: "200; data.role matches the user; httpOnly cookie cp_token is set",
  }),
  tc("TC-AUTH-002", "TS-AUTH-01", "Login with wrong password is rejected", {
    type: "Negative", priority: "High", method: API,
    pre: "User lan.tn exists", data: "lan.tn / wrong-password",
    steps: ["POST /api/auth/login"],
    expected: "401 INVALID_CREDENTIALS; no cookie set",
  }),
  tc("TC-AUTH-003", "TS-AUTH-01", "Unknown username gets the same message as wrong password", {
    type: "Security", priority: "Medium", method: API,
    pre: "-", data: "no.such.user / any",
    steps: ["POST /api/auth/login with unknown user", "Compare message with TC-AUTH-002"],
    expected: "401 with identical error code and message (no user enumeration)",
  }),
  tc("TC-AUTH-004", "TS-AUTH-01", "Login with missing fields", {
    type: "Validation", priority: "Medium", method: API,
    pre: "-", data: "{} and {username:'lan.tn'}",
    steps: ["POST /api/auth/login with incomplete body"],
    expected: "400 VALIDATION_ERROR with field details",
  }),
  tc("TC-AUTH-005", "TS-AUTH-01", "Malformed JSON body", {
    type: "Error Handling", priority: "Low", method: API,
    pre: "-", data: "'{username:'",
    steps: ["POST /api/auth/login with broken JSON"],
    expected: "400 BAD_JSON (not 500)",
  }),
  tc("TC-AUTH-006", "TS-AUTH-01", "Protected endpoint without session", {
    type: "Security", priority: "Critical", method: API,
    pre: "No cookie", data: "-",
    steps: ["GET /api/auth/me", "POST /api/orders"],
    expected: "401 UNAUTHENTICATED for both",
  }),
  tc("TC-AUTH-007", "TS-AUTH-01", "Logout ends the browser session", {
    type: "Positive", priority: "High", method: API,
    pre: "Logged in as lan.tn", data: "-",
    steps: ["POST /api/auth/logout", "GET /api/auth/me"],
    expected: "Logout 200; /me returns 401",
  }),
  tc("TC-AUTH-008", "TS-AUTH-01", "Token captured before logout cannot be reused", {
    type: "Security", priority: "Medium", method: API,
    pre: "Token of lan.tn captured from login cookie", data: "Authorization: Bearer <old token>",
    steps: ["Login, capture token", "Logout", "GET /api/auth/me with the old token as Bearer"],
    expected: "401 – a logged-out session must not stay valid",
  }),
  tc("TC-AUTH-009", "TS-AUTH-01", "Tampered or forged JWT is rejected", {
    type: "Security", priority: "Critical", method: API,
    pre: "-", data: "JWT with modified payload role=admin",
    steps: ["GET /api/auth/me with forged Bearer token"],
    expected: "401",
  }),
  tc("TC-AUTH-010", "TS-AUTH-01", "Repeated failed logins are throttled", {
    type: "Security", priority: "Medium", method: APIP,
    pre: "-", data: "15 wrong passwords for lan.tn",
    steps: ["Send 15 failed logins in a row", "Inspect status codes"],
    expected: "Requests after a threshold are throttled (429) or the account is temporarily locked",
  }),
  tc("TC-AUTH-011", "TS-AUTH-01", "Each role lands on its home screen after login", {
    type: "Positive", priority: "High", method: UI,
    pre: "Logged out", data: "lan.tn, minh.pc, hoa.ql, an.admin",
    steps: ["Open /login", "Sign in"],
    expected: "cashier→/checkout, barista→/bar, manager & admin→/checkout with role-specific menu",
  }),
  tc("TC-AUTH-012", "TS-AUTH-01", "Wrong password shows a generic error on the form", {
    type: "Negative", priority: "Medium", method: UI,
    pre: "Logged out", data: "lan.tn / wrong",
    steps: ["Submit login form"],
    expected: "Alert 'Sai tên đăng nhập hoặc mật khẩu'; still on /login",
  }),
  tc("TC-AUTH-013", "TS-AUTH-01", "Deep link requires login and returns to the requested page", {
    type: "Positive", priority: "High", method: UI,
    pre: "Logged out", data: "/checkout",
    steps: ["Open /checkout", "Sign in on the redirected login page"],
    expected: "Redirected to /login?next=%2Fcheckout, then back to /checkout",
  }),
  tc("TC-AUTH-014", "TS-AUTH-01", "Logout from the header", {
    type: "Positive", priority: "High", method: UI,
    pre: "Logged in as lan.tn", data: "-",
    steps: ["Click 'Đăng xuất'", "Open /checkout again"],
    expected: "Back on /login; protected page redirects to login",
  }),
  tc("TC-AUTH-015", "TS-SEC-02", "Login 'next' parameter cannot redirect outside the app", {
    type: "Security", priority: "Medium", method: UI,
    pre: "Logged out", data: "/login?next=https://example.com",
    steps: ["Sign in through the crafted URL"],
    expected: "User stays on localhost (role home page)",
  }),

  // ---------- Role & permission ----------
  tc("TC-SEC-001", "TS-SEC-01", "Cashier cannot list orders or read reports", {
    type: "Security", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "-",
    steps: ["GET /api/orders?from&to", "GET /api/reports/summary", "GET /api/reports/cashiers"],
    expected: "403 FORBIDDEN for all",
  }),
  tc("TC-SEC-002", "TS-SEC-01", "Cashier and manager cannot create or edit products", {
    type: "Security", priority: "Critical", method: API,
    pre: "Logged in as lan.tn, then hoa.ql", data: "PATCH basePrice=1000; POST new product",
    steps: ["PATCH /api/products/1", "POST /api/products", "GET /api/products/1/price-history"],
    expected: "403 for all; price unchanged",
  }),
  tc("TC-SEC-003", "TS-SEC-01", "Barista cannot create orders or open order details", {
    type: "Security", priority: "Critical", method: API,
    pre: "Logged in as minh.pc", data: "valid order body",
    steps: ["POST /api/orders", "GET /api/orders/1"],
    expected: "403 for both; no order created",
  }),
  tc("TC-SEC-004", "TS-SEC-01", "Non-barista roles cannot use bar endpoints", {
    type: "Security", priority: "High", method: API,
    pre: "Logged in as lan.tn", data: "-",
    steps: ["GET /api/bar/orders", "PATCH /api/bar/orders/1"],
    expected: "403",
  }),
  tc("TC-SEC-005", "TS-SEC-01", "Manager can read reports and order list", {
    type: "Positive", priority: "High", method: API,
    pre: "Logged in as hoa.ql", data: "-",
    steps: ["GET /api/orders", "GET /api/reports/summary"],
    expected: "200 for both",
  }),
  tc("TC-SEC-006", "TS-SEC-01", "Cashier UI shows only the sales screen; other screens show 403", {
    type: "Security", priority: "High", method: UI,
    pre: "Logged in as lan.tn", data: "/history, /products, /bar",
    steps: ["Read header navigation", "Open each restricted URL"],
    expected: "Nav = ['Bán hàng']; restricted pages render the 403 view",
  }),
  tc("TC-SEC-007", "TS-SEC-01", "Manager UI cannot open product management", {
    type: "Security", priority: "High", method: UI,
    pre: "Logged in as hoa.ql", data: "/products",
    steps: ["Open /products"],
    expected: "403 view; nav has 'Bán hàng' and 'Lịch sử & Doanh thu' only",
  }),
  tc("TC-SEC-008", "TS-SEC-01", "Barista UI cannot open checkout", {
    type: "Security", priority: "High", method: UI,
    pre: "Logged in as minh.pc", data: "/checkout",
    steps: ["Open /checkout"],
    expected: "403 view",
  }),
  tc("TC-SEC-009", "TS-SEC-02", "SQL injection in order search is treated as text", {
    type: "Security", priority: "Critical", method: API,
    pre: "Logged in as hoa.ql", data: "q=' OR 1=1 --",
    steps: ["GET /api/orders?q=' OR 1=1 --"],
    expected: "200 with 0 rows (or 400); never 500; no extra rows",
  }),
  tc("TC-SEC-010", "TS-SEC-02", "Product name containing HTML/script is rendered as text", {
    type: "Security", priority: "High", method: UI,
    pre: "Admin created product named <img src=x onerror=alert(1)>", data: "XSS payload",
    steps: ["Open /checkout as cashier", "Look for the product card"],
    expected: "Name displayed literally; no dialog/alert fired",
  }),

  // ---------- Product management ----------
  tc("TC-PRD-001", "TS-PRD-01", "Menu endpoint returns products with size surcharges", {
    type: "Positive", priority: "High", method: API,
    pre: "Logged in", data: "-",
    steps: ["GET /api/products"],
    expected: "200; seeded products present; meta.surcharges = {S:0, M:0, L:6000}",
  }),
  tc("TC-PRD-002", "TS-PRD-01", "Admin creates a product", {
    type: "Positive", priority: "High", method: API,
    pre: "Logged in as an.admin", data: "name 'QA Trà vải <run>', categoryId 2, basePrice 41000",
    steps: ["POST /api/products", "GET /api/products"],
    expected: "201; product returned with isAvailable=true; listed in menu",
  }),
  tc("TC-PRD-003", "TS-PRD-01", "Duplicate product name is rejected", {
    type: "Negative", priority: "Medium", method: API,
    pre: "Product from TC-PRD-002 exists", data: "same name",
    steps: ["POST /api/products with the same name"],
    expected: "409 DUPLICATE",
  }),
  tc("TC-PRD-004", "TS-PRD-01", "Invalid prices are rejected", {
    type: "Boundary", priority: "Critical", method: API,
    pre: "Logged in as an.admin", data: "basePrice 0, -1000, 1500.5, '30000'",
    steps: ["POST /api/products with each invalid price"],
    expected: "400 VALIDATION_ERROR for every value",
  }),
  tc("TC-PRD-005", "TS-PRD-01", "Price upper boundary", {
    type: "Boundary", priority: "Medium", method: API,
    pre: "Logged in as an.admin", data: "10,000,000 and 10,000,001",
    steps: ["PATCH price to 10,000,001", "PATCH price to 10,000,000", "Restore price"],
    expected: "10,000,001 → 400; 10,000,000 → 200",
  }),
  tc("TC-PRD-006", "TS-PRD-01", "Product name validation", {
    type: "Validation", priority: "Medium", method: API,
    pre: "Logged in as an.admin", data: "'' , '   ', 101 chars",
    steps: ["POST /api/products with each name"],
    expected: "400 VALIDATION_ERROR",
  }),
  tc("TC-PRD-007", "TS-PRD-01", "Unknown category is rejected", {
    type: "Negative", priority: "Medium", method: API,
    pre: "Logged in as an.admin", data: "categoryId 9999",
    steps: ["POST /api/products"],
    expected: "400 (no 500)",
  }),
  tc("TC-PRD-008", "TS-PRD-02", "Price change is recorded in price history", {
    type: "Integration", priority: "Critical", method: API,
    pre: "QA product exists", data: "41000 → 43000",
    steps: ["PATCH basePrice", "GET /api/products/:id/price-history"],
    expected: "Newest entry oldPrice 41000, newPrice 43000, changedBy = admin full name",
  }),
  tc("TC-PRD-009", "TS-PRD-02", "Changing only the price keeps a sold-out item sold out (regression)", {
    type: "Regression", priority: "High", method: API,
    pre: "QA product set isAvailable=false", data: "PATCH {basePrice}",
    steps: ["PATCH isAvailable=false", "PATCH basePrice only", "Read product"],
    expected: "isAvailable stays false",
  }),
  tc("TC-PRD-010", "TS-PRD-01", "Empty PATCH and unknown product", {
    type: "Negative", priority: "Low", method: API,
    pre: "Logged in as an.admin", data: "{} ; id 999999",
    steps: ["PATCH /api/products/:id with {}", "PATCH /api/products/999999"],
    expected: "400 and 404",
  }),
  tc("TC-PRD-011", "TS-PRD-02", "Old orders keep the price at time of sale", {
    type: "Data Integrity", priority: "Critical", method: APIP,
    pre: "QA product at price P1", data: "order before and after price change",
    steps: ["Create order at P1", "Change price to P2", "Create second order", "Read both orders"],
    expected: "First order unitPrice P1, second P2; first order total unchanged",
  }),
  tc("TC-PRD-012", "TS-PRD-01", "Renaming a product to an existing name", {
    type: "Negative", priority: "Low", method: API,
    pre: "QA product exists", data: "name 'Cà phê đen'",
    steps: ["PATCH name"],
    expected: "409 DUPLICATE",
  }),
  tc("TC-PRD-013", "TS-PRD-01", "Admin edits price in UI; L price is auto-calculated", {
    type: "Positive", priority: "High", method: UI,
    pre: "Logged in as an.admin; QA product exists", data: "new price 44000",
    steps: ["Open /products", "Click 'Sửa' on the QA product", "Type price", "Save"],
    expected: "L price shows 50.000đ; toast 'Đã lưu'; table shows 44.000đ / 50.000đ",
  }),
  tc("TC-PRD-014", "TS-PRD-01", "Invalid price in UI blocks saving", {
    type: "Validation", priority: "High", method: UI,
    pre: "Product edit panel open", data: "0, -5, 12.5, abc",
    steps: ["Type each value"],
    expected: "Field marked invalid; 'Lưu thay đổi' disabled",
  }),
  tc("TC-PRD-015", "TS-PRD-01", "Search and category filter on product screen", {
    type: "Positive", priority: "Low", method: UI,
    pre: "Logged in as an.admin", data: "search 'trà', category 'Bánh'",
    steps: ["Type in search", "Select category"],
    expected: "Only matching rows shown",
  }),
  tc("TC-PRD-016", "TS-PRD-01", "Marking an item sold out disables it on the sales screen", {
    type: "Integration", priority: "High", method: UI,
    pre: "QA product available", data: "Trạng thái = Hết hàng",
    steps: ["Admin sets 'Hết hàng' and saves", "Cashier opens /checkout"],
    expected: "Card shows 'HẾT HÀNG' and is disabled",
  }),

  // ---------- Cart (UI) ----------
  tc("TC-CART-001", "TS-CART-01", "Add a drink: one line, size M, qty 1", {
    type: "Positive", priority: "Critical", method: UI,
    pre: "Logged in as lan.tn on /checkout", data: "Cà phê sữa 29.000đ",
    steps: ["Click 'Thêm Cà phê sữa'"],
    expected: "1 line, size M selected, qty 1, total 29.000đ",
  }),
  tc("TC-CART-002", "TS-CART-01", "Adding the same item again increases quantity", {
    type: "Positive", priority: "High", method: UI,
    pre: "Cart has Cà phê sữa ×1", data: "-",
    steps: ["Click the same card again"],
    expected: "Still 1 line, qty 2, total 58.000đ",
  }),
  tc("TC-CART-003", "TS-CART-01", "Size L adds 6.000đ per cup", {
    type: "Positive", priority: "Critical", method: UI,
    pre: "Cart has Bạc xỉu ×2 size M", data: "-",
    steps: ["Select size L"],
    expected: "Line total 76.000đ; note 'Size L +6.000đ'",
  }),
  tc("TC-CART-004", "TS-CART-01", "Changing size into an existing line merges the lines", {
    type: "Positive", priority: "Medium", method: UI,
    pre: "Cart has Trà đào M×1 and Trà đào L×1", data: "-",
    steps: ["Switch the L line to M"],
    expected: "One line Trà đào M ×2",
  }),
  tc("TC-CART-005", "TS-CART-02", "Minus button is disabled at quantity 1", {
    type: "Boundary", priority: "Medium", method: UI,
    pre: "Line qty 2", data: "-",
    steps: ["Click minus"],
    expected: "qty 1; minus disabled",
  }),
  tc("TC-CART-006", "TS-CART-02", "Plus button stops at 50", {
    type: "Boundary", priority: "High", method: UI,
    pre: "Line qty typed 49", data: "-",
    steps: ["Click plus once"],
    expected: "qty 50; plus disabled; Pay enabled",
  }),
  tc("TC-CART-007", "TS-CART-02", "Typing 51 blocks payment", {
    type: "Boundary", priority: "Critical", method: UI,
    pre: "Line exists", data: "51",
    steps: ["Type 51 in quantity"],
    expected: "Error message on the line; Pay disabled",
  }),
  tc("TC-CART-008", "TS-CART-02", "Typing 0, -1, 1.5 or letters blocks payment", {
    type: "Negative", priority: "Critical", method: UI,
    pre: "Line exists", data: "0, -1, 1.5, abc",
    steps: ["Type each value"],
    expected: "Error shown and Pay disabled for each",
  }),
  tc("TC-CART-009", "TS-CART-02", "Same drink across sizes cannot exceed 50 cups", {
    type: "Boundary", priority: "Critical", method: UI,
    pre: "Cà phê đen M×30 and L×21", data: "-",
    steps: ["Build both lines"],
    expected: "Error on the lines; Pay disabled",
  }),
  tc("TC-CART-010", "TS-CART-01", "Remove a line and clear the cart", {
    type: "Positive", priority: "Medium", method: UI,
    pre: "Cart with 2 lines", data: "-",
    steps: ["Click ✕ on one line", "Click 'Xoá đơn' and confirm"],
    expected: "Line removed; then cart empty and Pay disabled",
  }),
  tc("TC-CART-011", "TS-CART-01", "Pastry has no size selector", {
    type: "Positive", priority: "Medium", method: UI,
    pre: "-", data: "Croissant",
    steps: ["Add Croissant"],
    expected: "'Không chọn size' shown; price 35.000đ",
  }),
  tc("TC-CART-012", "TS-CART-01", "Sold-out item cannot be added", {
    type: "Negative", priority: "High", method: UI,
    pre: "Trà sen vàng is sold out", data: "-",
    steps: ["Look at the card"],
    expected: "Card disabled with 'HẾT HÀNG'",
  }),
  tc("TC-CART-013", "TS-CART-01", "Search menu and filter by category", {
    type: "Positive", priority: "Medium", method: UI,
    pre: "-", data: "'TRÀ' (upper case), tab 'Bánh'",
    steps: ["Type in search", "Clear and select category tab"],
    expected: "Case-insensitive match on Vietnamese names; tab shows only that category",
  }),
  tc("TC-CART-014", "TS-CART-01", "Empty cart cannot be paid", {
    type: "Negative", priority: "High", method: UI,
    pre: "Empty cart", data: "-",
    steps: ["Inspect Pay button"],
    expected: "Disabled",
  }),

  // ---------- Order API ----------
  tc("TC-ORD-001", "TS-ORD-01", "Order total is calculated by the server", {
    type: "Positive", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "Cà phê sữa M×2 + Bạc xỉu L×1",
    steps: ["POST /api/orders"],
    expected: "201; total 96000 = 2×29000 + (32000+6000); line totals correct",
  }),
  tc("TC-ORD-002", "TS-ORD-01", "Client-supplied price and total are ignored", {
    type: "Security", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "items[].price=1, total=1",
    steps: ["POST /api/orders with fake prices"],
    expected: "201; total uses database prices (29000)",
  }),
  tc("TC-ORD-003", "TS-ORD-02", "Quantity 0 is rejected", {
    type: "Boundary", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "qty 0", steps: ["POST /api/orders"], expected: "400",
  }),
  tc("TC-ORD-004", "TS-ORD-02", "Negative quantity is rejected", {
    type: "Negative", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "qty -1", steps: ["POST /api/orders"], expected: "400 (old bug returned 201)",
  }),
  tc("TC-ORD-005", "TS-ORD-02", "Decimal and string quantities are rejected", {
    type: "Negative", priority: "High", method: API,
    pre: "Logged in as lan.tn", data: "qty 1.5 ; qty '2'", steps: ["POST /api/orders"], expected: "400 for both",
  }),
  tc("TC-ORD-006", "TS-ORD-02", "Quantity 50 is accepted", {
    type: "Boundary", priority: "High", method: API,
    pre: "Logged in as lan.tn", data: "Cà phê đen M×50", steps: ["POST /api/orders"], expected: "201; total 1,250,000",
  }),
  tc("TC-ORD-007", "TS-ORD-02", "Quantity 51 is rejected", {
    type: "Boundary", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "qty 51", steps: ["POST /api/orders"], expected: "400",
  }),
  tc("TC-ORD-008", "TS-ORD-02", "Same product across sizes is capped at 50", {
    type: "Boundary", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "M×30 + L×21 ; M×25 + L×25",
    steps: ["POST 51 cups split by size", "POST 50 cups split by size"],
    expected: "51 → 400 QTY_LIMIT; 50 → 201",
  }),
  tc("TC-ORD-009", "TS-ORD-02", "Empty order is rejected", {
    type: "Negative", priority: "Critical", method: API,
    pre: "Logged in as lan.tn", data: "items []", steps: ["POST /api/orders"], expected: "400",
  }),
  tc("TC-ORD-010", "TS-ORD-02", "More than 30 lines is rejected", {
    type: "Boundary", priority: "Low", method: API,
    pre: "Logged in as lan.tn", data: "31 lines / 30 lines", steps: ["POST each"], expected: "31 → 400; 30 → 201",
  }),
  tc("TC-ORD-011", "TS-ORD-02", "Unknown product is rejected", {
    type: "Negative", priority: "High", method: API,
    pre: "Logged in as lan.tn", data: "productId 999999", steps: ["POST /api/orders"], expected: "400 UNKNOWN_PRODUCT",
  }),
  tc("TC-ORD-012", "TS-ORD-02", "Sold-out product is rejected and nothing is stored", {
    type: "Negative", priority: "Critical", method: API,
    pre: "Trà sen vàng (id 6) sold out", data: "productId 6 + a valid line",
    steps: ["POST /api/orders", "Compare order count before/after"],
    expected: "409 SOLD_OUT; order count unchanged",
  }),
  tc("TC-ORD-013", "TS-ORD-02", "Invalid size, channel and counter are rejected", {
    type: "Validation", priority: "Medium", method: API,
    pre: "Logged in as lan.tn", data: "size XL ; channel 'grab' ; counterNo 3",
    steps: ["POST each invalid body"], expected: "400 for each",
  }),
  tc("TC-ORD-014", "TS-ORD-01", "Size S is charged the base price", {
    type: "Positive", priority: "Medium", method: API,
    pre: "Logged in as lan.tn", data: "Trà đào S×1", steps: ["POST /api/orders"], expected: "total 39000",
  }),
  tc("TC-ORD-015", "TS-ORD-01", "Pastry ordered as size L is not surcharged", {
    type: "Business Rule", priority: "High", method: API,
    pre: "Business rule: pastries (Bánh) have no size", data: "Croissant size L ×1",
    steps: ["POST /api/orders"],
    expected: "Request rejected (400) or charged 35000 – never 41000",
  }),
  tc("TC-ORD-016", "TS-ORD-03", "Order code format and daily sequence", {
    type: "Positive", priority: "High", method: API,
    pre: "Logged in as lan.tn", data: "2 consecutive orders",
    steps: ["POST two orders", "Compare codes"],
    expected: "CP-YYYYMMDD-NNNN with today's Vietnam date; second = first + 1",
  }),
  tc("TC-ORD-017", "TS-ORD-01", "Order detail is consistent", {
    type: "Data Integrity", priority: "High", method: API,
    pre: "Order from TC-ORD-001", data: "-",
    steps: ["GET /api/orders/:id"],
    expected: "lineTotal = unitPrice×qty; total = Σ lineTotal; cashierName = Lê Thị Lan",
  }),
  tc("TC-ORD-018", "TS-ORD-02", "Unknown and malformed order id", {
    type: "Negative", priority: "Low", method: API,
    pre: "Logged in as lan.tn", data: "999999 ; abc", steps: ["GET /api/orders/999999", "GET /api/orders/abc"],
    expected: "404 and 400",
  }),
  tc("TC-ORD-019", "TS-ORD-03", "30 concurrent orders get unique consecutive codes", {
    type: "Concurrency", priority: "Critical", method: APIP,
    pre: "Logged in as lan.tn and tuan.tn", data: "30 parallel POST /api/orders from 2 counters",
    steps: ["Fire 30 requests at once", "Collect codes"],
    expected: "All 201; 30 distinct codes; sequence has no gaps or duplicates",
  }),
  tc("TC-ORD-020", "TS-ORD-03", "A retried identical request does not charge twice", {
    type: "Payment Integrity", priority: "High", method: APIP,
    pre: "Logged in as lan.tn", data: "same body sent twice within 1s (client retry)",
    steps: ["POST identical body twice", "Count orders created"],
    expected: "Only one order is created (idempotency) or the retry is rejected",
  }),

  // ---------- Checkout & invoice (UI) ----------
  tc("TC-PAY-001", "TS-PAY-01", "Checkout end-to-end produces a correct invoice", {
    type: "Positive", priority: "Critical", method: UI,
    pre: "Logged in as lan.tn", data: "Cà phê sữa M×2 + Bạc xỉu L×1",
    steps: ["Build the cart", "Check total on button", "Click THANH TOÁN"],
    expected: "Button shows 96.000đ; receipt /receipt/:id shows code, both lines, TỔNG CỘNG 96.000đ; print dialog opens once",
  }),
  tc("TC-PAY-002", "TS-PAY-01", "Channel and counter are printed on the invoice", {
    type: "Positive", priority: "High", method: UI,
    pre: "Logged in as lan.tn", data: "Kênh GrabFood, Quầy 2",
    steps: ["Select GrabFood and Quầy 2", "Pay"],
    expected: "Receipt shows 'Kênh: GrabFood' and 'Quầy 2'",
  }),
  tc("TC-PAY-003", "TS-PAY-01", "Reprint the previous order", {
    type: "Positive", priority: "Medium", method: UI,
    pre: "An order was just paid", data: "-",
    steps: ["Click '＋ Đơn mới'", "Click '↺ In lại đơn trước'"],
    expected: "Receipt of the previous order opens (no new order created)",
  }),
  tc("TC-PAY-004", "TS-PAY-02", "Double-clicking Pay creates only one order", {
    type: "Payment Integrity", priority: "Critical", method: UI,
    pre: "Cart with 1 item", data: "dblclick on Pay",
    steps: ["Count today's orders via API", "Double-click THANH TOÁN", "Count again"],
    expected: "Exactly one new order",
  }),
  tc("TC-PAY-005", "TS-PAY-02", "Item sold out while in the cart", {
    type: "Negative", priority: "High", method: UI,
    pre: "QA product in cart; admin marks it sold out via API", data: "-",
    steps: ["Click THANH TOÁN"],
    expected: "Error message shown; cart kept; no order created; menu refreshed showing HẾT HÀNG",
  }),
  tc("TC-PAY-006", "TS-PAY-02", "Price changed while in the cart", {
    type: "Payment Integrity", priority: "High", method: UI,
    pre: "QA product in cart at P1; admin changes price to P2 via API", data: "P1 → P2",
    steps: ["Note total on Pay button", "Pay", "Read receipt total"],
    expected: "Customer is charged the amount shown at confirmation, or the cashier is warned before charging",
  }),
  tc("TC-PAY-007", "TS-PAY-02", "Session expired before paying", {
    type: "Negative", priority: "Medium", method: UI,
    pre: "Cart with items; cookies cleared", data: "-",
    steps: ["Click THANH TOÁN"],
    expected: "Redirected to /login?next=/checkout; no order created",
  }),
  tc("TC-PAY-008", "TS-PAY-01", "Receipt of a non-existent order", {
    type: "Negative", priority: "Low", method: UI,
    pre: "Logged in as lan.tn", data: "/receipt/999999",
    steps: ["Open URL"],
    expected: "Error box 'Không tìm thấy đơn'",
  }),

  // ---------- Order history ----------
  tc("TC-HIS-001", "TS-HIS-01", "Order list count matches the database for a date range", {
    type: "Data Integrity", priority: "High", method: APIP,
    pre: "Logged in as hoa.ql", data: "from 2026-12-04 to 2026-12-10",
    steps: ["GET /api/orders", "Count orders in DB by Vietnam date"],
    expected: "meta.total equals DB count",
  }),
  tc("TC-HIS-002", "TS-HIS-01", "Filter by channel and cashier", {
    type: "Positive", priority: "Medium", method: API,
    pre: "Logged in as hoa.ql", data: "channel=grabfood ; cashierId=3",
    steps: ["GET /api/orders with each filter"],
    expected: "Every row matches the filter",
  }),
  tc("TC-HIS-003", "TS-HIS-01", "Search by part of the order code", {
    type: "Positive", priority: "Medium", method: API,
    pre: "Logged in as hoa.ql", data: "q=20261205-000", steps: ["GET /api/orders?q="], expected: "Only codes containing the text",
  }),
  tc("TC-HIS-004", "TS-HIS-01", "Pagination limits", {
    type: "Boundary", priority: "Low", method: API,
    pre: "Logged in as hoa.ql", data: "pageSize 100 / 101 ; page 9999",
    steps: ["GET with each"], expected: "100 → 200; 101 → 400; page 9999 → 200 with empty data",
  }),
  tc("TC-HIS-005", "TS-HIS-01", "Invalid date input", {
    type: "Validation", priority: "Low", method: API,
    pre: "Logged in as hoa.ql", data: "from=10/12/2026 ; from > to",
    steps: ["GET /api/orders with each"], expected: "400 for both (consistent with reports)",
  }),
  tc("TC-HIS-006", "TS-HIS-01", "A new order appears at the top of history with the same total", {
    type: "Integration", priority: "High", method: UI,
    pre: "Order created by cashier", data: "-",
    steps: ["Manager opens /history (Hôm nay)"],
    expected: "First row = new order code with the server total",
  }),
  tc("TC-HIS-007", "TS-HIS-01", "Expand order detail and reprint", {
    type: "Positive", priority: "Medium", method: UI,
    pre: "Manager on /history", data: "-",
    steps: ["Click 'Xem' on first row", "Click 'In lại'"],
    expected: "Item lines shown with unit price and line total; receipt opens",
  }),
  tc("TC-HIS-008", "TS-HIS-01", "CSV export matches the filtered list", {
    type: "Integration", priority: "Medium", method: UI,
    pre: "Manager on /history, range 7 days", data: "-",
    steps: ["Click 'Xuất Excel (CSV)'", "Read the downloaded file"],
    expected: "UTF-8 BOM, header row, data rows = order total shown; totals are integers",
  }),
  tc("TC-HIS-009", "TS-HIS-01", "Search box filters the table", {
    type: "Positive", priority: "Low", method: UI,
    pre: "Manager on /history", data: "code of the newest order",
    steps: ["Type the code"], expected: "Exactly one row",
  }),

  // ---------- Reports ----------
  tc("TC-RPT-001", "TS-RPT-01", "Revenue, order count and cups equal database sums", {
    type: "Data Integrity", priority: "Critical", method: APIP,
    pre: "Logged in as hoa.ql", data: "2026-12-04 → 2026-12-10",
    steps: ["GET /api/reports/summary", "Compute the same figures in SQL (Vietnam time)"],
    expected: "orders, revenue, cups, avgOrder and sizeLPct match",
  }),
  tc("TC-RPT-002", "TS-RPT-01", "Previous period has the same length and ends the day before", {
    type: "Positive", priority: "High", method: APIP,
    pre: "Logged in as hoa.ql", data: "2026-12-08 → 2026-12-10",
    steps: ["GET summary", "Compare meta.previousPeriod and previous KPIs with SQL"],
    expected: "previousPeriod 2026-12-05 → 2026-12-07; KPIs match SQL",
  }),
  tc("TC-RPT-003", "TS-RPT-01", "Hourly breakdown adds up to the period totals", {
    type: "Data Integrity", priority: "High", method: APIP,
    pre: "Data includes orders outside 06:00–21:59 (e.g. orders created during this test run)", data: "today",
    steps: ["GET summary for today", "Sum byHour"],
    expected: "Σ byHour.orders = current.orders and Σ revenue = current.revenue",
  }),
  tc("TC-RPT-004", "TS-RPT-01", "Channel breakdown adds up to totals", {
    type: "Data Integrity", priority: "High", method: APIP,
    pre: "Logged in as hoa.ql", data: "7 days", steps: ["Sum byChannel"], expected: "Equal to current totals",
  }),
  tc("TC-RPT-005", "TS-RPT-01", "Top products are the 5 best sellers", {
    type: "Data Integrity", priority: "Medium", method: APIP,
    pre: "Logged in as hoa.ql", data: "7 days", steps: ["Compare with SQL ranking"], expected: "Same 5 products and cups, sorted desc",
  }),
  tc("TC-RPT-006", "TS-RPT-01", "Channel filter applies to KPIs", {
    type: "Positive", priority: "Medium", method: APIP,
    pre: "Logged in as hoa.ql", data: "channel=shopeefood", steps: ["GET summary", "Compare with SQL"], expected: "KPIs only count ShopeeFood orders",
  }),
  tc("TC-RPT-007", "TS-RPT-01", "from later than to is rejected", {
    type: "Validation", priority: "Low", method: API,
    pre: "Logged in as hoa.ql", data: "from 2026-12-10, to 2026-12-01", steps: ["GET summary"], expected: "400",
  }),
  tc("TC-RPT-008", "TS-RPT-01", "A new order is reflected immediately in today's revenue", {
    type: "Integration", priority: "High", method: APIP,
    pre: "Logged in as hoa.ql and lan.tn", data: "Order 39000",
    steps: ["Read today's revenue", "Create order", "Read again"],
    expected: "Revenue +39000, orders +1",
  }),
  tc("TC-RPT-009", "TS-RPT-01", "Dashboard KPI cards match the API", {
    type: "UI", priority: "Medium", method: UI,
    pre: "Manager on /history, preset 7 ngày", data: "-",
    steps: ["Read KPI cards", "Call the API with the same range"],
    expected: "Revenue and order count on cards equal API values",
  }),

  // ---------- Bar ----------
  tc("TC-BAR-001", "TS-BAR-01", "New order appears in the bar queue with items", {
    type: "Integration", priority: "High", method: API,
    pre: "Order created by cashier", data: "-",
    steps: ["Login minh.pc", "GET /api/bar/orders"],
    expected: "Order in pending with its items and sizes",
  }),
  tc("TC-BAR-002", "TS-BAR-01", "Mark done and undo", {
    type: "Positive", priority: "High", method: API,
    pre: "Order pending", data: "status done → pending",
    steps: ["PATCH status done", "PATCH status pending"],
    expected: "done: barDoneAt set; pending: barDoneAt null",
  }),
  tc("TC-BAR-003", "TS-BAR-01", "Invalid bar status and unknown order", {
    type: "Negative", priority: "Low", method: API,
    pre: "Logged in as minh.pc", data: "status 'cooking' ; id 999999",
    steps: ["PATCH each"], expected: "400 and 404",
  }),
  tc("TC-BAR-004", "TS-BAR-01", "Barista UI: done moves the ticket, undo brings it back", {
    type: "Positive", priority: "High", method: UI,
    pre: "New order exists", data: "-",
    steps: ["Open /bar", "Click '✓ Đã pha xong' on the ticket", "Click 'Hoàn tác'"],
    expected: "Ticket moves to 'Đã pha xong' list, then back to pending",
  }),
  tc("TC-BAR-005", "TS-BAR-01", "Bar screen refreshes automatically", {
    type: "Positive", priority: "Medium", method: UI,
    pre: "Barista on /bar", data: "Order created via API after page load",
    steps: ["Wait without reloading"],
    expected: "New ticket appears within ~15 seconds",
  }),

  // ---------- Database integrity ----------
  tc("TC-DB-001", "TS-DB-01", "Every order has at least one item", { type: "Data Integrity", priority: "Critical", method: DB, pre: "-", data: "all orders", steps: ["Run SQL check"], expected: "0 violations" }),
  tc("TC-DB-002", "TS-DB-01", "Order total equals the sum of its lines", { type: "Data Integrity", priority: "Critical", method: DB, pre: "-", data: "all orders", steps: ["Run SQL check"], expected: "0 violations" }),
  tc("TC-DB-003", "TS-DB-01", "Line total equals unit price × qty", { type: "Data Integrity", priority: "Critical", method: DB, pre: "-", data: "all items", steps: ["Run SQL check"], expected: "0 violations" }),
  tc("TC-DB-004", "TS-DB-01", "Quantity per product per order is 1–50", { type: "Data Integrity", priority: "Critical", method: DB, pre: "-", data: "all items", steps: ["Run SQL check"], expected: "0 violations" }),
  tc("TC-DB-005", "TS-DB-01", "Order codes are unique and dated in Vietnam time", { type: "Data Integrity", priority: "High", method: DB, pre: "-", data: "all orders", steps: ["Run SQL check"], expected: "0 violations" }),
  tc("TC-DB-006", "TS-DB-01", "Unit price = a real product price + size surcharge", { type: "Data Integrity", priority: "Critical", method: DB, pre: "-", data: "all items", steps: ["Run SQL check against current price and price history"], expected: "0 violations" }),
  tc("TC-DB-007", "TS-DB-01", "Pastry lines are never surcharged", { type: "Business Rule", priority: "High", method: DB, pre: "-", data: "items of category Bánh", steps: ["Run SQL check"], expected: "0 violations" }),
  tc("TC-DB-008", "TS-DB-01", "Price history rows are meaningful and attributed", { type: "Data Integrity", priority: "High", method: DB, pre: "-", data: "product_price_history", steps: ["Run SQL check"], expected: "0 rows with old=new or missing changed_by" }),
  tc("TC-DB-009", "TS-DB-01", "bar_done_at is set exactly when status is done", { type: "Data Integrity", priority: "Medium", method: DB, pre: "-", data: "orders", steps: ["Run SQL check"], expected: "0 violations" }),
  tc("TC-DB-010", "TS-DB-01", "Passwords are stored as bcrypt hashes", { type: "Security", priority: "Critical", method: DB, pre: "-", data: "users", steps: ["Run SQL check"], expected: "Every hash starts with $2 and is 60 chars" }),
  tc("TC-DB-011", "TS-DB-01", "Orders are only created by selling roles", { type: "Data Integrity", priority: "High", method: DB, pre: "-", data: "orders × users", steps: ["Run SQL check"], expected: "0 orders by baristas or inactive users" }),

  // ---------- General UI ----------
  tc("TC-UI-001", "TS-UI-01", "No browser console errors on any screen", {
    type: "UI", priority: "Medium", method: UI,
    pre: "Each role logged in", data: "/checkout, /bar, /history, /products, /receipt/:id",
    steps: ["Open each screen with the role allowed to use it"], expected: "No console errors or uncaught exceptions",
  }),
  tc("TC-UI-002", "TS-UI-01", "Checkout is usable on a 768px tablet", {
    type: "UI", priority: "Low", method: UI,
    pre: "Viewport 768×1024", data: "-",
    steps: ["Open /checkout", "Add an item", "Scroll to Pay"], expected: "No horizontal scroll; cart and Pay reachable",
  }),
];

// Modules from the master prompt that do not exist in the product (verified in code, DB schema and UI).
export const NOT_APPLICABLE = [
  ["Authentication", "Forgot password", "No endpoint or screen; login page says 'contact the owner'"],
  ["Authentication", "User management", "Users only come from seed data; no API or screen"],
  ["Product Management", "Delete product / manage categories", "No DELETE endpoint; categories are read-only"],
  ["Order Management", "Notes, toppings, cancel order", "No columns, endpoints or UI"],
  ["Order Management", "Order status lifecycle (new/processing/completed/cancelled/refunded)", "Only bar_status pending/done exists"],
  ["Table Management", "Tables, transfer, merge, split", "Only counter number 1–2 and sales channel"],
  ["Payment", "Cash/transfer, discount, promotion, tax, service charge, refund", "Creating an order = paid; no payment records"],
  ["Inventory", "Ingredients, stock, recipes", "Only the sold-out flag on products"],
];
