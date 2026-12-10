// Builds api/CoffeePOS.postman_collection.json. Test scripts are written as JS functions and
// serialised into Postman "exec" lines, so the collection stays importable into the Postman app.
// Request names start with the TC ID; "SETUP ..." requests only prepare data and are not reported.
import { writeFileSync } from "node:fs";

const body = (fn) => {
  const src = fn.toString();
  return src.slice(src.indexOf("{") + 1, src.lastIndexOf("}")).split("\n");
};

function req(name, method, path, { json, raw, headers = [], test, pre } = {}) {
  const item = {
    name,
    request: {
      method,
      header: [...(json !== undefined || raw !== undefined ? [{ key: "Content-Type", value: "application/json" }] : []), ...headers],
      url: { raw: `{{baseUrl}}${path}`, host: ["{{baseUrl}}"], path: path.replace(/^\//, "").split("?")[0].split("/") },
    },
    event: [],
  };
  const query = path.split("?")[1];
  if (query) {
    item.request.url.query = query.split("&").map((kv) => {
      const [key, ...v] = kv.split("=");
      return { key, value: v.join("=") };
    });
  }
  if (json !== undefined) item.request.body = { mode: "raw", raw: JSON.stringify(json, null, 2) };
  if (raw !== undefined) item.request.body = { mode: "raw", raw };
  if (pre) item.event.push({ listen: "prerequest", script: { type: "text/javascript", exec: body(pre) } });
  if (test) item.event.push({ listen: "test", script: { type: "text/javascript", exec: body(test) } });
  return item;
}

const login = (user) =>
  req(`SETUP login ${user}`, "POST", "/api/auth/login", {
    json: { username: user, password: "{{demoPassword}}" },
    test: () => {
      pm.test("logged in", () => pm.response.to.have.status(200));
    },
  });

const status = (code) =>
  // eslint-disable-next-line no-new-func
  new Function(`pm.test("status ${code}", () => pm.response.to.have.status(${code}));`);

const order = (items, extra = {}) => ({ channel: "counter", counterNo: 1, items, ...extra });

// ---------------------------------------------------------------- Authentication (no session)
const auth = [
  req("TC-AUTH-006 | GET /me without session", "GET", "/api/auth/me", {
    test: () => {
      pm.test("401 UNAUTHENTICATED", () => {
        pm.response.to.have.status(401);
        pm.expect(pm.response.json().error.code).to.eql("UNAUTHENTICATED");
      });
    },
  }),
  req("TC-AUTH-006 | POST /orders without session", "POST", "/api/orders", {
    json: order([{ productId: 1, size: "M", qty: 1 }]),
    test: () => {
      pm.test("401", () => pm.response.to.have.status(401));
    },
  }),
  req("TC-AUTH-002 | Wrong password", "POST", "/api/auth/login", {
    json: { username: "lan.tn", password: "wrong-password-123" },
    test: () => {
      pm.test("401 INVALID_CREDENTIALS", () => {
        pm.response.to.have.status(401);
        pm.expect(pm.response.json().error.code).to.eql("INVALID_CREDENTIALS");
      });
      pm.test("no session cookie issued", () => pm.expect(pm.response.headers.get("Set-Cookie")).to.be.undefined);
      pm.collectionVariables.set("wrongPwMessage", pm.response.json().error.message);
    },
  }),
  req("TC-AUTH-003 | Unknown username", "POST", "/api/auth/login", {
    json: { username: "no.such.user", password: "wrong-password-123" },
    test: () => {
      pm.test("401 with the same code and message as wrong password", () => {
        pm.response.to.have.status(401);
        const e = pm.response.json().error;
        pm.expect(e.code).to.eql("INVALID_CREDENTIALS");
        pm.expect(e.message).to.eql(pm.collectionVariables.get("wrongPwMessage"));
      });
    },
  }),
  req("TC-AUTH-004 | Empty body", "POST", "/api/auth/login", {
    json: {},
    test: () => {
      pm.test("400 VALIDATION_ERROR with details", () => {
        pm.response.to.have.status(400);
        const e = pm.response.json().error;
        pm.expect(e.code).to.eql("VALIDATION_ERROR");
        pm.expect(e.details).to.be.an("array").that.is.not.empty;
      });
    },
  }),
  req("TC-AUTH-004 | Missing password", "POST", "/api/auth/login", {
    json: { username: "lan.tn" },
    test: status(400),
  }),
  req("TC-AUTH-005 | Malformed JSON", "POST", "/api/auth/login", {
    raw: '{"username": "lan.tn", ',
    test: () => {
      pm.test("400 BAD_JSON", () => {
        pm.response.to.have.status(400);
        pm.expect(pm.response.json().error.code).to.eql("BAD_JSON");
      });
    },
  }),
  req("TC-AUTH-009 | Forged JWT (bad signature, role admin)", "GET", "/api/auth/me", {
    headers: [{ key: "Authorization", value: "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwidXNlcm5hbWUiOiJhbi5hZG1pbiIsImZ1bGxOYW1lIjoiWCIsInJvbGUiOiJhZG1pbiJ9.c2lnbmF0dXJlLWlzLWZha2U" }],
    test: status(401),
  }),
  req("TC-AUTH-009 | Unsigned JWT (alg none)", "GET", "/api/auth/me", {
    headers: [{ key: "Authorization", value: "Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJpZCI6MSwidXNlcm5hbWUiOiJhbi5hZG1pbiIsImZ1bGxOYW1lIjoiWCIsInJvbGUiOiJhZG1pbiJ9." }],
    test: status(401),
  }),
  ...[
    ["an.admin", "admin"],
    ["hoa.ql", "manager"],
    ["minh.pc", "barista"],
    ["lan.tn", "cashier"],
  ].map(([user, role]) =>
    req(`TC-AUTH-001 | Login ${role}`, "POST", "/api/auth/login", {
      json: { username: user, password: "{{demoPassword}}" },
      test: new Function(`
        pm.test("200 and role ${role}", () => {
          pm.response.to.have.status(200);
          pm.expect(pm.response.json().data.role).to.eql("${role}");
        });
        pm.test("httpOnly cookie cp_token", () => {
          const c = String(pm.response.headers.get("Set-Cookie") || "");
          pm.expect(c).to.include("cp_token=");
          pm.expect(c.toLowerCase()).to.include("httponly");
        });
        pm.collectionVariables.set("tokenLan", pm.cookies.get("cp_token") || "");
      `),
    }),
  ),
  req("TC-AUTH-007 | Logout", "POST", "/api/auth/logout", { test: status(200) }),
  req("TC-AUTH-007 | GET /me after logout", "GET", "/api/auth/me", { test: status(401) }),
  req("TC-AUTH-008 | Reuse token captured before logout", "GET", "/api/auth/me", {
    headers: [{ key: "Authorization", value: "Bearer {{tokenLan}}" }],
    pre: () => {
      if (!pm.collectionVariables.get("tokenLan")) throw new Error("token was not captured at login");
    },
    test: () => {
      pm.test("old token is rejected after logout (expected 401)", () => pm.response.to.have.status(401));
    },
  }),
];

// ---------------------------------------------------------------- Cashier
const cashier = [
  login("lan.tn"),
  req("TC-PRD-001 | Menu with surcharges", "GET", "/api/products", {
    test: () => {
      const j = pm.response.json();
      pm.test("200", () => pm.response.to.have.status(200));
      pm.test("seeded products present", () => {
        const names = j.data.map((p) => p.name);
        ["Cà phê đen", "Cà phê sữa", "Bạc xỉu", "Croissant"].forEach((n) => pm.expect(names).to.include(n));
      });
      pm.test("surcharges S=0 M=0 L=6000", () => pm.expect(j.meta.surcharges).to.eql({ S: 0, M: 0, L: 6000 }));
    },
  }),
  req("TC-ORD-001 | Server computes total 96000", "POST", "/api/orders", {
    json: order([
      { productId: 2, size: "M", qty: 2 },
      { productId: 3, size: "L", qty: 1 },
    ]),
    test: () => {
      const d = pm.response.json().data;
      pm.test("201", () => pm.response.to.have.status(201));
      pm.test("total 96000", () => pm.expect(d.total).to.eql(96000));
      pm.test("line totals 58000 and 38000", () => {
        pm.expect(d.items.map((i) => i.lineTotal)).to.eql([58000, 38000]);
        pm.expect(d.items[1].unitPrice).to.eql(38000);
      });
      pm.collectionVariables.set("orderId1", d.id);
    },
  }),
  req("TC-ORD-017 | Order detail consistency", "GET", "/api/orders/{{orderId1}}", {
    test: () => {
      const d = pm.response.json().data;
      pm.test("200", () => pm.response.to.have.status(200));
      pm.test("lineTotal = unitPrice × qty", () => d.items.forEach((i) => pm.expect(i.lineTotal).to.eql(i.unitPrice * i.qty)));
      pm.test("total = Σ lineTotal", () => pm.expect(d.total).to.eql(d.items.reduce((s, i) => s + i.lineTotal, 0)));
      pm.test("cashier is Lê Thị Lan, counter 1, bar pending", () => {
        pm.expect(d.cashierName).to.eql("Lê Thị Lan");
        pm.expect(d.counterNo).to.eql(1);
        pm.expect(d.barStatus).to.eql("pending");
      });
    },
  }),
  req("TC-ORD-002 | Fake client price and total are ignored", "POST", "/api/orders", {
    json: { ...order([{ productId: 2, size: "M", qty: 1, price: 1, unitPrice: 1 }]), total: 1 },
    test: () => {
      pm.test("201 and total from DB (29000)", () => {
        pm.response.to.have.status(201);
        pm.expect(pm.response.json().data.total).to.eql(29000);
      });
    },
  }),
  req("TC-ORD-003 | qty 0", "POST", "/api/orders", { json: order([{ productId: 1, size: "M", qty: 0 }]), test: status(400) }),
  req("TC-ORD-004 | qty -1", "POST", "/api/orders", { json: order([{ productId: 1, size: "M", qty: -1 }]), test: status(400) }),
  req("TC-ORD-005 | qty 1.5", "POST", "/api/orders", { json: order([{ productId: 1, size: "M", qty: 1.5 }]), test: status(400) }),
  req("TC-ORD-005 | qty as string", "POST", "/api/orders", { json: order([{ productId: 1, size: "M", qty: "2" }]), test: status(400) }),
  req("TC-ORD-006 | qty 50", "POST", "/api/orders", {
    json: order([{ productId: 1, size: "M", qty: 50 }]),
    test: () => {
      pm.test("201 and total 1,250,000", () => {
        pm.response.to.have.status(201);
        pm.expect(pm.response.json().data.total).to.eql(1250000);
      });
    },
  }),
  req("TC-ORD-007 | qty 51", "POST", "/api/orders", { json: order([{ productId: 1, size: "M", qty: 51 }]), test: status(400) }),
  req("TC-ORD-008 | 30 M + 21 L of one product", "POST", "/api/orders", {
    json: order([
      { productId: 1, size: "M", qty: 30 },
      { productId: 1, size: "L", qty: 21 },
    ]),
    test: () => {
      pm.test("400 QTY_LIMIT", () => {
        pm.response.to.have.status(400);
        pm.expect(pm.response.json().error.code).to.eql("QTY_LIMIT");
      });
    },
  }),
  req("TC-ORD-008 | 25 M + 25 L of one product", "POST", "/api/orders", {
    json: order([
      { productId: 1, size: "M", qty: 25 },
      { productId: 1, size: "L", qty: 25 },
    ]),
    test: () => {
      pm.test("201 total 25×25000 + 25×31000", () => {
        pm.response.to.have.status(201);
        pm.expect(pm.response.json().data.total).to.eql(1400000);
      });
    },
  }),
  req("TC-ORD-009 | Empty items", "POST", "/api/orders", { json: order([]), test: status(400) }),
  req("TC-ORD-010 | 31 lines", "POST", "/api/orders", {
    json: order(Array.from({ length: 31 }, () => ({ productId: 1, size: "M", qty: 1 }))),
    test: status(400),
  }),
  req("TC-ORD-010 | 30 lines", "POST", "/api/orders", {
    json: order(Array.from({ length: 30 }, () => ({ productId: 1, size: "M", qty: 1 }))),
    test: status(201),
  }),
  req("TC-ORD-011 | Unknown product", "POST", "/api/orders", {
    json: order([{ productId: 999999, size: "M", qty: 1 }]),
    test: () => {
      pm.test("400 UNKNOWN_PRODUCT", () => {
        pm.response.to.have.status(400);
        pm.expect(pm.response.json().error.code).to.eql("UNKNOWN_PRODUCT");
      });
    },
  }),
  req("SETUP order before sold-out attempt", "POST", "/api/orders", {
    json: order([{ productId: 1, size: "M", qty: 1 }]),
    test: () => {
      pm.collectionVariables.set("codeBefore", pm.response.json().data.code);
    },
  }),
  req("TC-ORD-012 | Sold-out product with a valid line", "POST", "/api/orders", {
    json: order([
      { productId: 1, size: "M", qty: 1 },
      { productId: 6, size: "M", qty: 1 },
    ]),
    test: () => {
      pm.test("409 SOLD_OUT", () => {
        pm.response.to.have.status(409);
        pm.expect(pm.response.json().error.code).to.eql("SOLD_OUT");
      });
    },
  }),
  req("TC-ORD-012 | No order was stored by the rejected request", "POST", "/api/orders", {
    json: order([{ productId: 1, size: "M", qty: 1 }]),
    test: () => {
      const seq = (c) => Number(c.slice(-4));
      pm.test("next code follows the previous one (no hidden order)", () => {
        pm.response.to.have.status(201);
        pm.expect(seq(pm.response.json().data.code)).to.eql(seq(pm.collectionVariables.get("codeBefore")) + 1);
      });
    },
  }),
  req("TC-ORD-013 | Size XL", "POST", "/api/orders", { json: order([{ productId: 1, size: "XL", qty: 1 }]), test: status(400) }),
  req("TC-ORD-013 | Channel 'grab'", "POST", "/api/orders", { json: order([{ productId: 1, size: "M", qty: 1 }], { channel: "grab" }), test: status(400) }),
  req("TC-ORD-013 | Counter 3", "POST", "/api/orders", { json: order([{ productId: 1, size: "M", qty: 1 }], { counterNo: 3 }), test: status(400) }),
  req("TC-ORD-014 | Size S at base price", "POST", "/api/orders", {
    json: order([{ productId: 5, size: "S", qty: 1 }]),
    test: () => {
      pm.test("201 total 39000", () => {
        pm.response.to.have.status(201);
        pm.expect(pm.response.json().data.total).to.eql(39000);
      });
    },
  }),
  req("TC-ORD-015 | Croissant ordered as size L", "POST", "/api/orders", {
    json: order([{ productId: 8, size: "L", qty: 1 }]),
    test: () => {
      pm.test("rejected (400) or charged 35000 – never surcharged", () => {
        if (pm.response.code === 400) return;
        pm.expect(pm.response.code).to.eql(201);
        pm.expect(pm.response.json().data.total, "pastry must not get the size L surcharge").to.eql(35000);
      });
    },
  }),
  req("TC-ORD-016 | First of two consecutive orders", "POST", "/api/orders", {
    json: order([{ productId: 1, size: "M", qty: 1 }]),
    test: () => {
      const code = pm.response.json().data.code;
      const vnDate = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, "");
      pm.test("format CP-YYYYMMDD-NNNN with today's Vietnam date", () => pm.expect(code).to.match(new RegExp(`^CP-${vnDate}-\\d{4}$`)));
      pm.collectionVariables.set("codeA", code);
    },
  }),
  req("TC-ORD-016 | Second of two consecutive orders", "POST", "/api/orders", {
    json: order([{ productId: 1, size: "M", qty: 1 }]),
    test: () => {
      const a = pm.collectionVariables.get("codeA");
      const b = pm.response.json().data.code;
      pm.test("second code = first + 1, same day", () => {
        pm.expect(b.slice(0, 12)).to.eql(a.slice(0, 12));
        pm.expect(Number(b.slice(-4))).to.eql(Number(a.slice(-4)) + 1);
      });
    },
  }),
  req("TC-ORD-018 | Unknown order id", "GET", "/api/orders/999999", { test: status(404) }),
  req("TC-ORD-018 | Malformed order id", "GET", "/api/orders/abc", { test: status(400) }),
  req("TC-SEC-001 | Cashier lists orders", "GET", "/api/orders?from=2026-12-01&to=2026-12-31", { test: status(403) }),
  req("TC-SEC-001 | Cashier reads report summary", "GET", "/api/reports/summary?from=2026-12-01&to=2026-12-31", { test: status(403) }),
  req("TC-SEC-001 | Cashier reads cashier list", "GET", "/api/reports/cashiers", { test: status(403) }),
  req("TC-SEC-002 | Cashier patches product price", "PATCH", "/api/products/1", { json: { basePrice: 1000 }, test: status(403) }),
  req("TC-SEC-002 | Cashier creates product", "POST", "/api/products", {
    json: { name: "Hack", categoryId: 1, basePrice: 1000 },
    test: status(403),
  }),
  req("TC-SEC-002 | Cashier reads price history", "GET", "/api/products/1/price-history", { test: status(403) }),
  req("TC-SEC-004 | Cashier reads bar queue", "GET", "/api/bar/orders", { test: status(403) }),
  req("TC-SEC-004 | Cashier changes bar status", "PATCH", "/api/bar/orders/{{orderId1}}", { json: { status: "done" }, test: status(403) }),
  req("SETUP order for bar tests", "POST", "/api/orders", {
    json: order([
      { productId: 7, size: "L", qty: 2 },
      { productId: 8, size: "M", qty: 1 },
    ], { channel: "shopeefood", counterNo: 2 }),
    test: () => {
      pm.collectionVariables.set("barOrderId", pm.response.json().data.id);
    },
  }),
];

// ---------------------------------------------------------------- Manager
const manager = [
  login("hoa.ql"),
  req("TC-SEC-002 | Manager patches product price", "PATCH", "/api/products/1", { json: { basePrice: 1000 }, test: status(403) }),
  req("TC-SEC-002 | Manager creates product", "POST", "/api/products", {
    json: { name: "Hack", categoryId: 1, basePrice: 1000 },
    test: status(403),
  }),
  req("TC-SEC-002 | Price of product 1 is unchanged", "GET", "/api/products", {
    test: () => {
      pm.test("Cà phê đen still 25000", () => pm.expect(pm.response.json().data.find((p) => p.id === 1).basePrice).to.eql(25000));
    },
  }),
  req("TC-SEC-005 | Manager lists orders", "GET", "/api/orders?from=2026-12-01&to=2026-12-31", { test: status(200) }),
  req("TC-SEC-005 | Manager reads report summary", "GET", "/api/reports/summary?from=2026-12-01&to=2026-12-31", { test: status(200) }),
  req("TC-SEC-009 | SQL injection in q", "GET", "/api/orders?from=2026-12-01&to=2026-12-31&q=' OR 1=1 --", {
    test: () => {
      pm.test("not 500 and no rows leaked", () => {
        pm.expect(pm.response.code).to.be.oneOf([200, 400]);
        if (pm.response.code === 200) pm.expect(pm.response.json().meta.total).to.eql(0);
      });
    },
  }),
  req("TC-SEC-009 | SQL injection in channel", "GET", "/api/orders?from=2026-12-01&to=2026-12-31&channel=counter' OR '1'='1", { test: status(400) }),
  req("TC-HIS-002 | Filter channel grabfood", "GET", "/api/orders?from=2026-12-04&to=2026-12-10&channel=grabfood&pageSize=100", {
    test: () => {
      const rows = pm.response.json().data;
      pm.test("rows returned and all grabfood", () => {
        pm.expect(rows.length).to.be.above(0);
        rows.forEach((r) => pm.expect(r.channel).to.eql("grabfood"));
      });
    },
  }),
  req("TC-HIS-002 | Filter cashier 3", "GET", "/api/orders?from=2026-12-04&to=2026-12-10&cashierId=3&pageSize=100", {
    test: () => {
      const rows = pm.response.json().data;
      pm.test("rows returned and all by Lê Thị Lan", () => {
        pm.expect(rows.length).to.be.above(0);
        rows.forEach((r) => pm.expect(r.cashierName).to.eql("Lê Thị Lan"));
      });
    },
  }),
  req("TC-HIS-003 | Search part of code", "GET", "/api/orders?from=2026-12-04&to=2026-12-10&q=20261205-000", {
    test: () => {
      const j = pm.response.json();
      pm.test("9 matches (0001–0009), all containing the text", () => {
        pm.expect(j.meta.total).to.eql(9);
        j.data.forEach((r) => pm.expect(r.code).to.include("20261205-000"));
      });
    },
  }),
  req("TC-HIS-004 | pageSize 100", "GET", "/api/orders?from=2026-12-04&to=2026-12-10&pageSize=100", {
    test: () => {
      pm.test("200 with 100 rows", () => {
        pm.response.to.have.status(200);
        pm.expect(pm.response.json().data.length).to.eql(100);
      });
    },
  }),
  req("TC-HIS-004 | pageSize 101", "GET", "/api/orders?from=2026-12-04&to=2026-12-10&pageSize=101", { test: status(400) }),
  req("TC-HIS-004 | page 9999", "GET", "/api/orders?from=2026-12-04&to=2026-12-10&page=9999", {
    test: () => {
      pm.test("200 with empty data", () => {
        pm.response.to.have.status(200);
        pm.expect(pm.response.json().data).to.eql([]);
      });
    },
  }),
  req("TC-HIS-005 | Date in dd/mm/yyyy", "GET", "/api/orders?from=10/12/2026&to=2026-12-10", { test: status(400) }),
  req("TC-HIS-005 | from later than to", "GET", "/api/orders?from=2026-12-10&to=2026-12-01", {
    test: () => {
      pm.test("400 (consistent with reports)", () => pm.response.to.have.status(400));
    },
  }),
  req("TC-RPT-007 | Report from later than to", "GET", "/api/reports/summary?from=2026-12-10&to=2026-12-01", { test: status(400) }),
];

// ---------------------------------------------------------------- Admin
const admin = [
  login("an.admin"),
  req("TC-PRD-002 | Create product", "POST", "/api/products", {
    pre: () => {
      pm.collectionVariables.set("qaName", `QA Trà vải ${Date.now()}`);
    },
    json: { name: "{{qaName}}", categoryId: 2, basePrice: 41000 },
    test: () => {
      const d = pm.response.json().data;
      pm.test("201, available by default, correct price", () => {
        pm.response.to.have.status(201);
        pm.expect(d.isAvailable).to.eql(true);
        pm.expect(d.basePrice).to.eql(41000);
        pm.expect(d.categoryName).to.eql("Trà");
      });
      pm.collectionVariables.set("qaProductId", d.id);
    },
  }),
  req("TC-PRD-002 | New product is on the menu", "GET", "/api/products", {
    test: () => {
      const id = Number(pm.collectionVariables.get("qaProductId"));
      pm.test("listed", () => pm.expect(pm.response.json().data.some((p) => p.id === id)).to.eql(true));
    },
  }),
  req("TC-PRD-003 | Duplicate name", "POST", "/api/products", {
    json: { name: "{{qaName}}", categoryId: 2, basePrice: 41000 },
    test: () => {
      pm.test("409 DUPLICATE", () => {
        pm.response.to.have.status(409);
        pm.expect(pm.response.json().error.code).to.eql("DUPLICATE");
      });
    },
  }),
  ...[
    ["0", 0],
    ["-1000", -1000],
    ["1500.5", 1500.5],
    ["string '30000'", "30000"],
  ].map(([label, price]) =>
    req(`TC-PRD-004 | Price ${label}`, "POST", "/api/products", {
      json: { name: `QA invalid price ${label}`, categoryId: 1, basePrice: price },
      test: status(400),
    }),
  ),
  ...[
    ["empty", ""],
    ["spaces only", "   "],
    ["101 chars", "Q".repeat(101)],
  ].map(([label, name]) =>
    req(`TC-PRD-006 | Name ${label}`, "POST", "/api/products", { json: { name, categoryId: 1, basePrice: 30000 }, test: status(400) }),
  ),
  req("TC-PRD-007 | Unknown category", "POST", "/api/products", {
    json: { name: "QA unknown category", categoryId: 9999, basePrice: 30000 },
    test: () => {
      pm.test("400, not 500", () => pm.response.to.have.status(400));
    },
  }),
  req("TC-PRD-008 | Change price 41000 → 43000", "PATCH", "/api/products/{{qaProductId}}", {
    json: { basePrice: 43000 },
    test: status(200),
  }),
  req("TC-PRD-008 | Price history records the change", "GET", "/api/products/{{qaProductId}}/price-history", {
    test: () => {
      const h = pm.response.json().data[0];
      pm.test("newest entry 41000 → 43000 by Nguyễn Văn An", () => {
        pm.expect(h.oldPrice).to.eql(41000);
        pm.expect(h.newPrice).to.eql(43000);
        pm.expect(h.changedBy).to.eql("Nguyễn Văn An");
      });
    },
  }),
  req("TC-PRD-005 | Price 10,000,001", "PATCH", "/api/products/{{qaProductId}}", { json: { basePrice: 10000001 }, test: status(400) }),
  req("TC-PRD-005 | Price 10,000,000", "PATCH", "/api/products/{{qaProductId}}", { json: { basePrice: 10000000 }, test: status(200) }),
  req("SETUP restore price 43000", "PATCH", "/api/products/{{qaProductId}}", { json: { basePrice: 43000 }, test: status(200) }),
  req("SETUP mark product sold out", "PATCH", "/api/products/{{qaProductId}}", { json: { isAvailable: false }, test: status(200) }),
  req("TC-PRD-009 | Price-only PATCH keeps item sold out", "PATCH", "/api/products/{{qaProductId}}", {
    json: { basePrice: 44000 },
    test: () => {
      pm.test("200 and isAvailable still false", () => {
        pm.response.to.have.status(200);
        pm.expect(pm.response.json().data.isAvailable).to.eql(false);
      });
    },
  }),
  req("SETUP make product available again", "PATCH", "/api/products/{{qaProductId}}", { json: { isAvailable: true }, test: status(200) }),
  req("TC-PRD-010 | Empty PATCH", "PATCH", "/api/products/{{qaProductId}}", { json: {}, test: status(400) }),
  req("TC-PRD-010 | Unknown product", "PATCH", "/api/products/999999", { json: { basePrice: 30000 }, test: status(404) }),
  req("TC-PRD-012 | Rename to an existing name", "PATCH", "/api/products/{{qaProductId}}", {
    json: { name: "Cà phê đen" },
    test: status(409),
  }),
];

// ---------------------------------------------------------------- Barista
const barista = [
  login("minh.pc"),
  req("TC-SEC-003 | Barista creates order", "POST", "/api/orders", {
    json: order([{ productId: 1, size: "M", qty: 1 }]),
    test: status(403),
  }),
  req("TC-SEC-003 | Barista opens order detail", "GET", "/api/orders/{{orderId1}}", { test: status(403) }),
  req("TC-BAR-001 | New order is pending with items", "GET", "/api/bar/orders", {
    test: () => {
      const id = Number(pm.collectionVariables.get("barOrderId"));
      const t = pm.response.json().data.pending.find((o) => o.id === id);
      pm.test("order in pending list", () => pm.expect(t).to.be.an("object"));
      pm.test("items with size and qty", () => {
        pm.expect(t.items).to.deep.include({ productName: "Matcha đá xay", size: "L", qty: 2 });
        pm.expect(t.channel).to.eql("shopeefood");
      });
    },
  }),
  req("TC-BAR-002 | Mark done", "PATCH", "/api/bar/orders/{{barOrderId}}", {
    json: { status: "done" },
    test: () => {
      const d = pm.response.json().data;
      pm.test("done with barDoneAt", () => {
        pm.expect(d.barStatus).to.eql("done");
        pm.expect(d.barDoneAt).to.be.a("string");
      });
    },
  }),
  req("TC-BAR-002 | Undo", "PATCH", "/api/bar/orders/{{barOrderId}}", {
    json: { status: "pending" },
    test: () => {
      const d = pm.response.json().data;
      pm.test("pending with barDoneAt null", () => {
        pm.expect(d.barStatus).to.eql("pending");
        pm.expect(d.barDoneAt).to.eql(null);
      });
    },
  }),
  req("TC-BAR-003 | Invalid status", "PATCH", "/api/bar/orders/{{barOrderId}}", { json: { status: "cooking" }, test: status(400) }),
  req("TC-BAR-003 | Unknown order", "PATCH", "/api/bar/orders/999999", { json: { status: "done" }, test: status(404) }),
  req("SETUP logout", "POST", "/api/auth/logout", { test: status(200) }),
];

const collection = {
  info: {
    name: "CoffeePOS API – QA",
    description:
      "API regression suite for CoffeePOS. Run against the QA environment only (database coffeepos_test).\n" +
      "Set demoPassword as a run-time variable; it is never stored in this file.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  variable: [],
  item: [
    { name: "1. Authentication", item: auth },
    { name: "2. Cashier", item: cashier },
    { name: "3. Manager", item: manager },
    { name: "4. Admin", item: admin },
    { name: "5. Barista", item: barista },
  ],
};

const environment = {
  name: "CoffeePOS QA",
  values: [
    { key: "baseUrl", value: "http://localhost:4200", enabled: true },
    { key: "demoPassword", value: "", enabled: true },
  ],
};

const here = new URL("../api/", import.meta.url);
writeFileSync(new URL("CoffeePOS.postman_collection.json", here), JSON.stringify(collection, null, 2));
writeFileSync(new URL("qa.postman_environment.json", here), JSON.stringify(environment, null, 2));
const count = collection.item.reduce((n, f) => n + f.item.length, 0);
console.log(`Wrote ${count} requests`);
