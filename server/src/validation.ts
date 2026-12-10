import { z } from "zod";

export const SIZES = ["S", "M", "L"] as const;
export const CHANNELS = ["counter", "grabfood", "shopeefood"] as const;
export const MAX_QTY_PER_PRODUCT = 50;

// Không có trường price: giá do server tự lấy trong DB (lỗi số 3 của server.js cũ).
// Trường lạ (vd. price, total) client gửi lên bị zod loại bỏ.
export const createOrderSchema = z.object({
  channel: z.enum(CHANNELS).default("counter"),
  counterNo: z.union([z.literal(1), z.literal(2)]),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        size: z.enum(SIZES),
        qty: z
          .number({ error: "Số lượng phải là số" })
          .int("Số lượng phải là số nguyên")
          .min(1, "Số lượng tối thiểu là 1")
          .max(MAX_QTY_PER_PRODUCT, `Số lượng tối đa là ${MAX_QTY_PER_PRODUCT}`),
      }),
    )
    .min(1, "Đơn phải có ít nhất một món")
    .max(30, "Đơn tối đa 30 dòng"),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(50),
  password: z.string().min(1).max(200),
});

const price = z.number().int("Giá phải là số nguyên").positive("Giá phải lớn hơn 0").max(10_000_000);

const productFields = z.object({
  name: z.string().trim().min(1).max(100),
  categoryId: z.number().int().positive(),
  basePrice: price,
  isAvailable: z.boolean(),
  imageUrl: z.string().url().max(500).nullable().optional(),
});

export const createProductSchema = productFields.extend({ isAvailable: z.boolean().default(true) });

// Không kế thừa default của createProductSchema: zod vẫn điền default trong .partial(),
// khiến PATCH chỉ đổi giá cũng mở bán lại món đang hết hàng.
export const updateProductSchema = productFields.partial().refine((v) => Object.keys(v).length > 0, {
  message: "Không có trường nào để cập nhật",
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có dạng YYYY-MM-DD");

// Dùng chung cho mọi bộ lọc theo kỳ, để lịch sử đơn và báo cáo từ chối cùng một kiểu khoảng ngày sai (BUG-003).
const validRange = (v: { from: string; to: string }) => v.from <= v.to;
const RANGE_ERROR = { message: "Ngày bắt đầu không được sau ngày kết thúc", path: ["from"] };

export const reportFilterSchema = z
  .object({
    from: isoDate,
    to: isoDate,
    channel: z.enum(CHANNELS).optional(),
    cashierId: z.coerce.number().int().positive().optional(),
  })
  .refine(validRange, RANGE_ERROR);

export const orderListSchema = z
  .object({
    from: isoDate,
    to: isoDate,
    channel: z.enum(CHANNELS).optional(),
    cashierId: z.coerce.number().int().positive().optional(),
    q: z.string().trim().max(30).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
  })
  .refine(validRange, RANGE_ERROR);

export const barStatusSchema = z.object({ status: z.enum(["pending", "done"]) });

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });
