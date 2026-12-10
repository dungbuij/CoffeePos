import { z } from "zod";
import { AUTH_COOKIE, ROLES, type Role } from "./auth.js";
import {
  CHANNELS,
  SIZES,
  barStatusSchema,
  createOrderSchema,
  createProductSchema,
  loginSchema,
  orderListSchema,
  reportFilterSchema,
  updateProductSchema,
} from "./validation.js";

// Request schema sinh từ chính các schema zod dùng để validate, nên tài liệu không lệch khỏi code.
type JsonSchema = Record<string, unknown>;
const input = (schema: z.ZodType): JsonSchema => {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  return rest;
};

function queryParams(schema: z.ZodType) {
  const json = input(schema) as { properties?: Record<string, JsonSchema>; required?: string[] };
  return Object.entries(json.properties ?? {}).map(([name, s]) => ({
    name,
    in: "query",
    required: json.required?.includes(name) ?? false,
    schema: s,
    ...(typeof s.description === "string" ? { description: s.description } : {}),
  }));
}

const idParam = { name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: unknown) => ({ "application/json": { schema } });

// Bọc theo định dạng { data, error, meta } của server.
function envelope(data: unknown, meta?: JsonSchema) {
  return {
    type: "object",
    required: ["data", "error", "meta"],
    properties: { data, error: { type: "null" }, meta: meta ?? { type: "object" } },
  };
}

const errorResponse = (description: string) => ({ description, content: json(ref("ErrorEnvelope")) });
const ERR = {
  400: errorResponse("Dữ liệu không hợp lệ (VALIDATION_ERROR, BAD_JSON, CONSTRAINT_VIOLATION...)"),
  401: errorResponse("Chưa đăng nhập hoặc phiên hết hạn (UNAUTHENTICATED)"),
  403: errorResponse("Không đủ quyền (FORBIDDEN)"),
  404: errorResponse("Không tìm thấy (NOT_FOUND)"),
};

const roles = (group: readonly Role[]) => `**Quyền:** ${group.join(", ")}`;
const secured = [{ cookieAuth: [] }, { bearerAuth: [] }];

function op(o: {
  tag: string;
  summary: string;
  description?: string;
  auth?: readonly Role[] | "any" | false;
  params?: unknown[];
  body?: JsonSchema;
  ok: { status?: number; description: string; schema: unknown };
  errors?: (keyof typeof ERR)[];
  extra?: Record<string, unknown>;
}) {
  const authText = o.auth === false ? "**Quyền:** công khai" : o.auth === "any" || !o.auth ? "**Quyền:** đã đăng nhập" : roles(o.auth);
  const errors = o.errors ?? [];
  const withAuthErrors: (keyof typeof ERR)[] =
    o.auth === false ? errors : [...new Set<keyof typeof ERR>([401, ...(o.auth === "any" || !o.auth ? [] : [403 as const]), ...errors])];
  return {
    tags: [o.tag],
    summary: o.summary,
    description: [o.description, authText].filter(Boolean).join("\n\n"),
    ...(o.auth === false ? { security: [] } : {}),
    ...(o.params ? { parameters: o.params } : {}),
    ...(o.body ? { requestBody: { required: true, content: json(o.body) } } : {}),
    responses: {
      [o.ok.status ?? 200]: { description: o.ok.description, content: json(o.ok.schema) },
      ...Object.fromEntries(withAuthErrors.sort().map((code) => [code, ERR[code]])),
      ...o.extra,
    },
  };
}

const schemas = {
  ErrorEnvelope: {
    type: "object",
    required: ["data", "error"],
    properties: {
      data: { type: "null" },
      error: {
        type: "object",
        required: ["code", "message"],
        properties: {
          code: { type: "string", example: "VALIDATION_ERROR" },
          message: { type: "string", example: "Dữ liệu không hợp lệ" },
          details: {
            description: "Với VALIDATION_ERROR: danh sách { path, message }",
            example: [{ path: "items.0.qty", message: "Số lượng tối đa là 50" }],
          },
        },
      },
    },
  },
  User: {
    type: "object",
    properties: {
      id: { type: "integer" },
      username: { type: "string", example: "lan.tn" },
      fullName: { type: "string", example: "Lê Thị Lan" },
      role: { type: "string", enum: ["cashier", "manager", "admin", "barista"] },
    },
  },
  Category: {
    type: "object",
    properties: { id: { type: "integer" }, name: { type: "string", example: "Cà phê" }, sortOrder: { type: "integer" } },
  },
  Product: {
    type: "object",
    properties: {
      id: { type: "integer" },
      name: { type: "string", example: "Cà phê sữa" },
      basePrice: { type: "integer", description: "Giá size M, VND", example: 29000 },
      isAvailable: { type: "boolean" },
      imageUrl: { type: ["string", "null"] },
      categoryId: { type: "integer" },
      categoryName: { type: "string" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  PriceHistory: {
    type: "object",
    properties: {
      oldPrice: { type: "integer" },
      newPrice: { type: "integer" },
      changedAt: { type: "string", format: "date-time" },
      changedBy: { type: ["string", "null"] },
    },
  },
  Order: {
    type: "object",
    properties: {
      id: { type: "integer" },
      code: { type: "string", example: "CP-20261210-0001" },
      channel: { type: "string", enum: [...CHANNELS] },
      counterNo: { type: "integer", enum: [1, 2] },
      total: { type: "integer", description: "Server tự tính từ giá trong DB", example: 96000 },
      barStatus: { type: "string", enum: ["pending", "done"] },
      createdAt: { type: "string", format: "date-time" },
      cashierName: { type: "string" },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            productName: { type: "string" },
            size: { type: "string", enum: [...SIZES] },
            qty: { type: "integer" },
            unitPrice: { type: "integer" },
            lineTotal: { type: "integer" },
          },
        },
      },
    },
  },
  OrderRow: {
    type: "object",
    properties: {
      id: { type: "integer" },
      code: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      channel: { type: "string", enum: [...CHANNELS] },
      cashierName: { type: "string" },
      cups: { type: "integer" },
      total: { type: "integer" },
      barStatus: { type: "string", enum: ["pending", "done"] },
    },
  },
  BarTicket: {
    type: "object",
    properties: {
      id: { type: "integer" },
      code: { type: "string" },
      channel: { type: "string", enum: [...CHANNELS] },
      createdAt: { type: "string", format: "date-time" },
      barDoneAt: { type: ["string", "null"], format: "date-time" },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: { productName: { type: "string" }, size: { type: "string" }, qty: { type: "integer" } },
        },
      },
    },
  },
  Kpis: {
    type: "object",
    properties: {
      orders: { type: "integer" },
      revenue: { type: "integer" },
      avgOrder: { type: "integer" },
      cups: { type: "integer" },
      sizeLPct: { type: "integer", description: "% số ly size L" },
    },
  },
};

const arrayOf = (name: string) => ({ type: "array", items: ref(name) });

export function buildOpenApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "CoffeePOS API",
      version: "1.0.0",
      description: [
        "API bán hàng cho quán cà phê. Mọi response có dạng `{ data, error, meta }`, tiền là số nguyên VND.",
        "",
        "**Cách thử:**",
        "1. Gọi `POST /api/auth/login`, cookie `cp_token` được lưu trong trình duyệt.",
        "2. Gọi các API còn lại, trình duyệt tự gửi kèm cookie.",
        "3. Đổi tài khoản thì gọi `POST /api/auth/logout` rồi đăng nhập lại.",
      ].join("\n"),
    },
    servers: [{ url: "/" }],
    tags: [
      { name: "Hệ thống" },
      { name: "Xác thực" },
      { name: "Menu" },
      { name: "Đơn hàng" },
      { name: "Quầy pha chế" },
      { name: "Báo cáo" },
    ],
    security: secured,
    components: {
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: AUTH_COOKIE },
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
      schemas,
    },
    paths: {
      "/api/health": {
        get: op({
          tag: "Hệ thống",
          summary: "Kiểm tra server và kết nối DB",
          auth: false,
          ok: { description: "Server chạy bình thường", schema: envelope({ type: "object" }) },
          extra: { 500: errorResponse("Không kết nối được DB") },
        }),
      },
      "/api/auth/login": {
        post: op({
          tag: "Xác thực",
          summary: "Đăng nhập",
          description: `Đăng nhập thành công thì server đặt cookie httpOnly \`${AUTH_COOKIE}\`, có hiệu lực 12 giờ. Sai username hay sai mật khẩu đều nhận cùng một thông báo.`,
          auth: false,
          body: input(loginSchema),
          ok: { description: "Đăng nhập thành công", schema: envelope(ref("User")) },
          errors: [400],
          extra: { 401: errorResponse("Sai tên đăng nhập hoặc mật khẩu (INVALID_CREDENTIALS)") },
        }),
      },
      "/api/auth/logout": {
        post: op({
          tag: "Xác thực",
          summary: "Đăng xuất: thu hồi token và xoá cookie",
          description: "Token gửi kèm (cookie hoặc Bearer) bị thu hồi ngay, dùng lại sẽ nhận 401. Phiên khác của cùng user không bị ảnh hưởng.",
          auth: false,
          ok: { description: "Đã đăng xuất", schema: envelope({ type: "null" }) },
        }),
      },
      "/api/auth/me": {
        get: op({ tag: "Xác thực", summary: "Người dùng hiện tại", auth: "any", ok: { description: "OK", schema: envelope(ref("User")) } }),
      },
      "/api/categories": {
        get: op({ tag: "Menu", summary: "Danh mục món", auth: "any", ok: { description: "OK", schema: envelope(arrayOf("Category")) } }),
      },
      "/api/products": {
        get: op({
          tag: "Menu",
          summary: "Danh sách món",
          description: "`meta.surcharges` là phụ thu theo size, ví dụ `{ \"L\": 6000 }`.",
          auth: "any",
          ok: {
            description: "OK",
            schema: envelope(arrayOf("Product"), {
              type: "object",
              properties: { surcharges: { type: "object", additionalProperties: { type: "integer" }, example: { L: 6000 } } },
            }),
          },
        }),
        post: op({
          tag: "Menu",
          summary: "Thêm món",
          auth: ROLES.ADMIN,
          body: input(createProductSchema),
          ok: { status: 201, description: "Đã tạo", schema: envelope(ref("Product")) },
          errors: [400],
          extra: { 409: errorResponse("Tên món đã tồn tại (DUPLICATE)") },
        }),
      },
      "/api/products/{id}": {
        patch: op({
          tag: "Menu",
          summary: "Sửa món, đổi giá, bật/tắt hết hàng",
          description: "Gửi ít nhất một trường. Mỗi lần đổi `basePrice`, server tự ghi lịch sử giá kèm người sửa.",
          auth: ROLES.ADMIN,
          params: [idParam],
          body: input(updateProductSchema),
          ok: { description: "Đã cập nhật", schema: envelope(ref("Product")) },
          errors: [400, 404],
          extra: { 409: errorResponse("Tên món đã tồn tại (DUPLICATE)") },
        }),
      },
      "/api/products/{id}/price-history": {
        get: op({
          tag: "Menu",
          summary: "Lịch sử đổi giá (20 lần gần nhất)",
          auth: ROLES.ADMIN,
          params: [idParam],
          ok: { description: "OK", schema: envelope(arrayOf("PriceHistory")) },
        }),
      },
      "/api/orders": {
        post: op({
          tag: "Đơn hàng",
          summary: "Tạo đơn và thanh toán",
          description: [
            "Quy tắc tính tiền:",
            "- Server **không nhận giá từ client**. Trường `price`/`total` gửi lên bị bỏ qua, giá lấy từ DB và cộng phụ thu size.",
            "- `qty` là số nguyên 1–50. Tổng một món, cộng mọi size, không được quá 50.",
            "- Mã đơn có dạng `CP-YYYYMMDD-NNNN`, đánh số theo ngày giờ VN.",
          ].join("\n"),
          auth: ROLES.SELLERS,
          body: {
            ...input(createOrderSchema),
            example: { channel: "counter", counterNo: 1, items: [{ productId: 1, size: "M", qty: 2 }, { productId: 3, size: "L", qty: 1 }] },
          },
          ok: { status: 201, description: "Đã tạo đơn", schema: envelope(ref("Order")) },
          errors: [400],
          extra: { 409: errorResponse("Món đã hết hàng (SOLD_OUT)") },
        }),
        get: op({
          tag: "Đơn hàng",
          summary: "Lịch sử đơn (lọc + phân trang)",
          description: "Ngày `from`/`to` tính theo giờ VN, lấy trọn cả hai ngày. `q` tìm theo một phần mã đơn.",
          auth: ROLES.MANAGERS,
          params: queryParams(orderListSchema),
          ok: {
            description: "OK",
            schema: envelope(arrayOf("OrderRow"), {
              type: "object",
              properties: { total: { type: "integer" }, page: { type: "integer" }, pageSize: { type: "integer" } },
            }),
          },
          errors: [400],
        }),
      },
      "/api/orders/{id}": {
        get: op({
          tag: "Đơn hàng",
          summary: "Chi tiết đơn (in lại hoá đơn)",
          auth: ROLES.SELLERS,
          params: [idParam],
          ok: { description: "OK", schema: envelope(ref("Order")) },
          errors: [404],
        }),
      },
      "/api/bar/orders": {
        get: op({
          tag: "Quầy pha chế",
          summary: "Đơn chờ pha và đơn đã pha trong 2 giờ gần nhất",
          auth: ROLES.BAR,
          ok: {
            description: "OK",
            schema: envelope(
              { type: "object", properties: { pending: arrayOf("BarTicket"), done: arrayOf("BarTicket") } },
              { type: "object", properties: { serverTime: { type: "string", format: "date-time" } } },
            ),
          },
        }),
      },
      "/api/bar/orders/{id}": {
        patch: op({
          tag: "Quầy pha chế",
          summary: "Đánh dấu đã pha xong / hoàn tác",
          auth: ROLES.BAR,
          params: [idParam],
          body: input(barStatusSchema),
          ok: {
            description: "Đã cập nhật",
            schema: envelope({
              type: "object",
              properties: {
                id: { type: "integer" },
                barStatus: { type: "string", enum: ["pending", "done"] },
                barDoneAt: { type: ["string", "null"], format: "date-time" },
              },
            }),
          },
          errors: [400, 404],
        }),
      },
      "/api/reports/summary": {
        get: op({
          tag: "Báo cáo",
          summary: "Doanh thu theo kỳ",
          description: "Trả về số liệu kỳ hiện tại và kỳ liền trước có cùng số ngày, đơn theo giờ (6h–21h), doanh thu theo kênh và top 5 món.",
          auth: ROLES.MANAGERS,
          params: queryParams(reportFilterSchema),
          ok: {
            description: "OK",
            schema: envelope({
              type: "object",
              properties: {
                current: ref("Kpis"),
                previous: ref("Kpis"),
                byHour: {
                  type: "array",
                  items: { type: "object", properties: { hour: { type: "integer" }, orders: { type: "integer" }, revenue: { type: "integer" } } },
                },
                byChannel: {
                  type: "array",
                  items: { type: "object", properties: { channel: { type: "string" }, orders: { type: "integer" }, revenue: { type: "integer" } } },
                },
                topProducts: {
                  type: "array",
                  items: { type: "object", properties: { productName: { type: "string" }, cups: { type: "integer" } } },
                },
              },
            }),
          },
          errors: [400],
        }),
      },
      "/api/reports/cashiers": {
        get: op({
          tag: "Báo cáo",
          summary: "Danh sách nhân viên bán hàng (cho bộ lọc)",
          auth: ROLES.MANAGERS,
          ok: {
            description: "OK",
            schema: envelope({ type: "array", items: { type: "object", properties: { id: { type: "integer" }, fullName: { type: "string" } } } }),
          },
        }),
      },
    },
  };
}
