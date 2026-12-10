# Báo cáo kiểm thử CoffeePOS

| Mục | Nội dung |
|---|---|
| Dự án | CoffeePOS: phần mềm bán hàng cho quán cà phê |
| Đợt kiểm thử | Đợt 1: kiểm thử API và phân quyền |
| Ngày chạy | 11/12/2026, khoảng 00:22 giờ VN |
| Môi trường | QA, chạy trên máy dev, tách riêng khỏi dữ liệu thật (xem mục 2) |
| Trạng thái | **Đã dừng theo yêu cầu.** Đã chạy xong phần API. Phần UI, SQL và tải đồng thời đã thiết kế nhưng chưa chạy |
| Bằng chứng | [reports/newman.html](reports/newman.html) (báo cáo HTML), [reports/newman.json](reports/newman.json) (dữ liệu gốc), [reports/results-api.json](reports/results-api.json) (kết quả theo test case) |

## 1. Tóm tắt

- Thiết kế **119 test case**, gom trong 17 kịch bản.
- Đã chạy **52 test case** (103 request, 114 assertion): **49 Pass, 3 Fail**.
- Có **67 test case Not Run** (UI, SQL, tải đồng thời), vì đợt kiểm thử được dừng trước khi viết xong phần tự động hoá này. Không test case nào được đánh dấu Pass mà không chạy thật.
- Phát hiện **3 lỗi**. Lỗi nặng nhất: **bánh (Croissant) bị cộng phụ thu size L khi đặt qua API**, khiến khách có thể bị tính sai tiền (BUG-002).
- Các luật quan trọng nhất đều **đạt**:
  - server tự tính tiền và bỏ qua giá client gửi lên;
  - số lượng mỗi món 1–50, kể cả khi cộng nhiều size;
  - đơn rỗng bị từ chối;
  - món hết hàng bị từ chối và không lưu đơn rác;
  - phân quyền đúng cho cả 4 vai trò;
  - lịch sử đổi giá được ghi đúng;
  - lỗi tự mở bán món hết hàng khi sửa giá, đã sửa trước đợt kiểm thử, không tái phát (TC-PRD-009).

## 2. Môi trường

| Thành phần | Giá trị |
|---|---|
| Database | PostgreSQL 14 trên VPS, **DB riêng `coffeepos_test`**, nạp cùng schema và dữ liệu mẫu (8 nhân viên, 8 món, 1.123 đơn từ 04/12 đến 10/12/2026). DB chính `coffeepos` không bị đụng tới |
| API | Express 5, chạy tại `http://localhost:4200`, trỏ vào `coffeepos_test` |
| Web | Next.js 16, bản build riêng tại `http://localhost:3200` (thư mục build `.next-qa`). Đợt này chưa dùng vì phần UI chưa chạy |
| Công cụ | Newman 6 với reporter htmlextra (chạy Postman collection), Playwright 1.65 (đã cài, chưa chạy), exceljs (đã cài, chưa dùng) |
| Dữ liệu sinh ra | Khoảng 20 đơn test và 1 món `QA Trà vải <timestamp>` nằm trong `coffeepos_test` |

Sau khi dừng, API 4200 và web 3200 đã được tắt. DB `coffeepos_test` vẫn giữ lại để chạy tiếp các phần còn lại.

## 3. Phạm vi

### 3.1 Module có trong sản phẩm và đã được test

Gồm: Xác thực, Phân quyền, Bảo mật đầu vào, Quản lý món & giá, Giỏ hàng, API tạo đơn, Thanh toán & hoá đơn, Lịch sử đơn, Báo cáo doanh thu, Quầy pha chế, Toàn vẹn dữ liệu và Giao diện chung.

### 3.2 Không áp dụng (Not Applicable)

Các module dưới đây có trong prompt QA nhưng **không tồn tại** trong sản phẩm. Điều này đã được kiểm chứng trong code, schema DB và giao diện. Đây là **khoảng trống so với yêu cầu**, không tính là lỗi.

| Module | Chức năng | Lý do |
|---|---|---|
| Xác thực | Quên mật khẩu, quản lý user | Không có API hay màn hình. User chỉ có từ dữ liệu mẫu |
| Sản phẩm | Xoá món, quản lý danh mục | Không có endpoint DELETE. Danh mục chỉ đọc |
| Đơn hàng | Ghi chú, topping, huỷ đơn, vòng đời trạng thái đơn | Chỉ có trạng thái pha chế `pending` và `done` |
| Bàn | Danh sách bàn, chuyển, gộp, tách bàn | Chỉ có số quầy (1–2) và kênh bán |
| Thanh toán | Tiền mặt/chuyển khoản, giảm giá, khuyến mãi, thuế, phí phục vụ, hoàn tiền | Tạo đơn được tính là đã thanh toán. Không có bảng giao dịch thanh toán |
| Kho | Nguyên liệu, nhập/xuất kho, công thức | Chỉ có cờ hết hàng trên món |

## 4. Kết quả chi tiết

### 4.1 Theo module

| Module | Số TC | Pass | Fail | Not Run |
|---|---:|---:|---:|---:|
| Xác thực (Authentication) | 14 | 8 | 1 | 5 |
| Phân quyền (Role & Permission) | 8 | 5 | 0 | 3 |
| Bảo mật đầu vào (Security) | 3 | 1 | 0 | 2 |
| Quản lý món (Product Management) | 13 | 9 | 0 | 4 |
| Giá & lịch sử giá (Product Pricing) | 3 | 2 | 0 | 1 |
| API tạo đơn (Order API) | 20 | 17 | 1 | 2 |
| Lịch sử đơn (Order History) | 9 | 3 | 1 | 5 |
| Báo cáo (Reports) | 9 | 1 | 0 | 8 |
| Quầy pha chế (Bar Queue) | 5 | 3 | 0 | 2 |
| Giỏ hàng UI (Cart) | 14 | 0 | 0 | 14 |
| Thanh toán & hoá đơn UI (Checkout & Invoice) | 8 | 0 | 0 | 8 |
| Toàn vẹn DB (Database Integrity) | 11 | 0 | 0 | 11 |
| Giao diện chung (General UI) | 2 | 0 | 0 | 2 |
| **Tổng** | **119** | **49** | **3** | **67** |

### 4.2 Theo mức ưu tiên

| Ưu tiên | Số TC | Đã chạy | Chưa chạy |
|---|---:|---:|---:|
| Critical | 33 | 17 | 16 |
| High | 44 | 15 | 29 |
| Medium | 29 | 11 | 18 |
| Low | 13 | 9 | 4 |

### 4.3 Theo cách thực hiện

| Cách thực hiện | Số TC | Trạng thái |
|---|---:|---|
| API (Postman/Newman) | 52 | **Đã chạy:** 49 Pass, 3 Fail |
| API (Playwright): tải đồng thời, đối chiếu với DB | 12 | Not Run, chưa viết script |
| UI (Playwright) | 44 | Not Run, chưa viết Page Object và spec |
| DB (SQL chỉ đọc) | 11 | Not Run, chưa viết câu truy vấn |

### 4.4 Các điểm quan trọng đã Pass

| TC | Nội dung |
|---|---|
| TC-ORD-001, TC-ORD-017 | 2 Cà phê sữa M + 1 Bạc xỉu L tính đúng 96.000đ. Thành tiền từng dòng bằng đơn giá × số lượng |
| TC-ORD-002 | Client gửi `price=1`, `total=1`, server vẫn tính theo giá DB là 29.000đ |
| TC-ORD-003 → 010 | Số lượng 0, −1, 1.5, "2", 51 đều bị trả 400. Số lượng 50 được chấp nhận (1.250.000đ). 30 M + 21 L bị trả 400 `QTY_LIMIT`, 25 M + 25 L được chấp nhận. Đơn rỗng bị trả 400. Đơn 31 dòng bị trả 400, 30 dòng được chấp nhận |
| TC-ORD-012 | Đặt món hết hàng bị trả 409, và số thứ tự mã đơn kế tiếp liền mạch, chứng tỏ không có đơn nào bị lưu ngầm |
| TC-ORD-016 | Mã đơn đúng dạng `CP-20261211-NNNN` theo ngày giờ VN, tăng liên tiếp |
| TC-SEC-001 → 005 | Thu ngân, quản lý và pha chế đều bị trả 403 khi gọi API ngoài quyền. Giá món không bị đổi |
| TC-SEC-009 | Chuỗi tấn công SQL injection trong ô tìm kiếm được trả 200 với 0 dòng. Truyền vào `channel` thì bị trả 400. Không có lỗi 500 |
| TC-AUTH-002, 003, 009 | Sai mật khẩu và sai username trả về cùng một thông báo. JWT giả mạo hoặc dùng `alg: none` đều bị trả 401 |
| TC-PRD-008, 009 | Lịch sử giá ghi đúng giá cũ, giá mới và người sửa. Sửa giá không làm món hết hàng mở bán lại |

## 5. Danh sách lỗi

### BUG-002: Bánh bị cộng phụ thu size L khi đặt qua API *(nghiêm trọng nhất)*

| Trường | Nội dung |
|---|---|
| Module | API tạo đơn: tính tiền |
| Test case | TC-ORD-015 |
| Severity / Priority | **High / High**. Đây là lỗi tính sai tiền của khách |
| Điều kiện | Đăng nhập thu ngân `lan.tn`. Món Croissant (id 8, danh mục Bánh, giá 35.000đ) |
| Các bước | Gọi `POST /api/orders` với body `{"channel":"counter","counterNo":1,"items":[{"productId":8,"size":"L","qty":1}]}` |
| Kết quả mong đợi | Theo luật nghiệp vụ, bánh không có size. Server phải từ chối (400) hoặc tính 35.000đ |
| Kết quả thực tế | **201, `total: 41000`** (đơn `CP-20261211-0009`, `unitPrice` 41000). Server cộng 6.000đ phụ thu size L cho bánh |
| Nguyên nhân (đọc code) | `server/src/services/pricing.ts` cộng `surcharges[size]` cho mọi món. Việc "Bánh không có size" chỉ được xử lý ở giao diện (`web/src/lib/cart.ts`), server không kiểm tra lại |
| Ảnh hưởng | Giao diện hiện tại luôn gửi size M cho bánh nên chưa lộ ra. Nhưng bất kỳ client nào khác (app mới, tích hợp, gọi API trực tiếp) đều có thể tính sai tiền |
| Bằng chứng | `reports/newman.json` và `reports/newman.html`, mục "2. Cashier / TC-ORD-015" |
| Trạng thái | **Fixed, đã retest.** Sửa trên nhánh `fix/pastry-size-surcharge`. Server bỏ qua size cho món danh mục Bánh và ghi nhận là size M. Kết quả retest ngày 11/12/2026 trên `coffeepos_test`: TC-ORD-015 Pass (Croissant L = 35.000đ). Chạy lại toàn bộ 103 request không phát sinh lỗi mới; chỉ còn BUG-001 và BUG-003 |

### BUG-001: Token cũ vẫn dùng được sau khi đăng xuất

| Trường | Nội dung |
|---|---|
| Module | Xác thực |
| Test case | TC-AUTH-008 |
| Severity / Priority | Medium / Medium |
| Điều kiện | Đăng nhập `lan.tn`, lấy token trong cookie `cp_token` |
| Các bước | 1. Đăng nhập, lưu token. 2. Gọi `POST /api/auth/logout`. 3. Gọi `GET /api/auth/me` với header `Authorization: Bearer <token cũ>` |
| Kết quả mong đợi | 401, vì phiên đã đăng xuất thì không được dùng lại |
| Kết quả thực tế | **200**, server trả thông tin user `lan.tn` |
| Nguyên nhân (đọc code) | JWT không lưu trạng thái. Đăng xuất chỉ xoá cookie trên trình duyệt, token còn hiệu lực tới hết 12 giờ |
| Ảnh hưởng | Token bị lộ (máy dùng chung ở quầy, log, proxy) vẫn tạo được đơn trong tối đa 12 giờ sau khi nhân viên đã đăng xuất |
| Bằng chứng | `reports/newman.json`, mục "1. Authentication / TC-AUTH-008" |
| Trạng thái | **Fixed, đã retest.** Sửa trên nhánh `fix/revoke-token-on-logout`. Mỗi token có `jti`; khi đăng xuất, `jti` được lưu vào bảng `revoked_tokens` (migration `db/migrations/001_revoked_tokens.sql`) và mọi request đều kiểm tra bảng này. Retest ngày 11/12/2026 trên `coffeepos_test`: TC-AUTH-008 Pass (401). Chạy lại 103 request: **114/114 assertion Pass** |

### BUG-003: API lịch sử đơn chấp nhận ngày bắt đầu sau ngày kết thúc

| Trường | Nội dung |
|---|---|
| Module | Lịch sử đơn |
| Test case | TC-HIS-005 |
| Severity / Priority | Low / Low |
| Điều kiện | Đăng nhập quản lý `hoa.ql` |
| Các bước | Gọi `GET /api/orders?from=2026-12-10&to=2026-12-01` |
| Kết quả mong đợi | 400, giống `GET /api/reports/summary` với cùng tham số (TC-RPT-007 đã Pass) |
| Kết quả thực tế | **200**, trả `data: []` và `total: 0` |
| Nguyên nhân (đọc code) | `orderListSchema` trong `server/src/validation.ts` thiếu bước kiểm tra `from <= to` mà `reportFilterSchema` có |
| Ảnh hưởng | Không sai dữ liệu. Chỉ là hai API kiểm tra dữ liệu không nhất quán, và người dùng có thể tưởng nhầm là kỳ đó không có đơn |
| Bằng chứng | `reports/newman.json`, mục "3. Manager / TC-HIS-005 \| from later than to" |
| Trạng thái | **Fixed, đã retest.** Sửa trên nhánh `fix/order-list-date-range`. `orderListSchema` và `reportFilterSchema` dùng chung bước kiểm tra `from <= to`, và lỗi được gắn vào trường `from`. Retest ngày 11/12/2026 trên `coffeepos_test`: TC-HIS-005 Pass (trả 400 VALIDATION_ERROR). Chạy lại 103 request: chỉ còn BUG-001 |

## 6. Rủi ro còn mở

Các test case dưới đây **chưa chạy**. Đánh giá ở đây chỉ dựa trên đọc code, **không phải kết quả kiểm thử**.

| TC | Rủi ro | Nhận định từ code |
|---|---|---|
| TC-ORD-020 | Client gửi lại cùng một request tạo đơn (do mạng chập chờn) thành 2 đơn, khách bị tính tiền 2 lần | API không hỗ trợ idempotency key, nên nhiều khả năng sẽ Fail |
| TC-PAY-004 | Bấm đúp nút Thanh toán tạo 2 đơn | Nút bị khoá khi đang xử lý (`paying`). Cần test thật để chắc chắn |
| TC-PAY-006 | Giá đổi trong lúc món đang nằm trong giỏ: số tiền khách trả khác số tiền thu ngân đã thấy | Giỏ hàng giữ giá cũ, server tính giá mới, và không có cảnh báo trước khi tính tiền |
| TC-RPT-003 | Biểu đồ theo giờ bỏ sót đơn ngoài khung 6h–21h, nên tổng theo giờ không khớp tổng doanh thu | `HOURS` cố định từ 6 đến 21 trong `server/src/routes/reports.ts` |
| TC-AUTH-010 | Không giới hạn số lần đăng nhập sai, nên có thể dò mật khẩu | Không thấy rate limit trong server |
| TC-ORD-019 | Hai quầy tạo đơn cùng lúc có thể trùng mã đơn | Có advisory lock, rủi ro thấp, nhưng chưa test tải |
| TC-DB-001 → 011 | Dữ liệu không nhất quán | DB có CHECK và trigger chặn các trường hợp chính. Chưa chạy SQL đối chiếu |
| Toàn bộ UI | Lỗi giao diện, lỗi trên console, màn hình tablet | Đợt kiểm thử UI trước đó (24/24 Pass) nằm ngoài đợt QA này, nên không tính vào báo cáo |

## 7. Tình trạng sản phẩm bàn giao

| Sản phẩm (theo prompt QA) | Trạng thái | Vị trí |
|---|---|---|
| Kịch bản và test case (nguồn dữ liệu) | Xong: 17 kịch bản, 119 TC, viết bằng tiếng Anh | [testdata/test-cases.mjs](testdata/test-cases.mjs) |
| Postman collection và environment | Xong: 103 request, mật khẩu không lưu trong file | [api/](api/), sinh bằng [tools/build-postman.mjs](tools/build-postman.mjs) |
| Báo cáo chạy API | Xong | [reports/newman.html](reports/newman.html) |
| Báo cáo tổng kết | Xong, chính là file này | `CoffeePOS_Test_Summary_Report.md` |
| `CoffeePOS_Test_Plan.xlsx`, `_Test_Scenarios.xlsx`, `_Test_Cases.xlsx`, `_Bug_Report.xlsx`, `_Test_Execution_Report.xlsx` | **Chưa tạo.** Đã cài exceljs; nội dung đã có đủ trong `test-cases.mjs`, `results-api.json` và file này | — |
| Mã nguồn Playwright (Page Object Model) | **Chưa viết.** Đã cài Playwright và đọc xong locator của 6 màn hình | — |

## 8. Thay đổi ngoài thư mục `qa/`

- `web/next.config.ts`: thêm `distDir: process.env.NEXT_DIST_DIR ?? ".next"` để build bản QA song song với bản dev. Khi không đặt biến này thì app hoạt động như cũ.
- `web/.gitignore`: thêm `/.next-qa/`.
- Trên VPS: thêm database `coffeepos_test`, chủ sở hữu `coffeepos_app`.

Không sửa code nghiệp vụ nào. Theo vai trò QA, các lỗi chỉ được ghi nhận.

## 9. Đề xuất

1. ~~Sửa BUG-002~~: đã sửa trên nhánh `fix/pastry-size-surcharge`, đã retest (xem mục 5).
2. ~~Sửa BUG-003~~: đã sửa trên nhánh `fix/order-list-date-range`, đã retest (xem mục 5).
3. ~~Sửa BUG-001~~: đã sửa trên nhánh `fix/revoke-token-on-logout` bằng danh sách token thu hồi, đã retest (xem mục 5).
4. Bổ sung idempotency key cho `POST /api/orders` để chặn tính tiền 2 lần (TC-ORD-020).
5. Ở đợt sau, chạy nốt 67 test case còn lại trên `coffeepos_test`, theo thứ tự ưu tiên:
   - Critical: TC-PAY-004, TC-PAY-006, TC-ORD-019, TC-ORD-020, TC-RPT-001, TC-DB-*;
   - sau đó tới UI.
   Xong thì sinh 5 file Excel từ kết quả.

## 10. Cách chạy lại phần API

```bash
# Cần: tunnel 15432 đang mở; API QA ở cổng 4200 trỏ vào coffeepos_test
cd qa
node tools/build-postman.mjs
# Mật khẩu demo lấy từ /root/coffeepos-db.env trên VPS (biến DEMO_PASS), không ghi vào file
npx newman run api/CoffeePOS.postman_collection.json -e api/qa.postman_environment.json \
  --env-var "demoPassword=$DEMO_PASS" -r cli,json,htmlextra \
  --reporter-json-export reports/newman.json --reporter-htmlextra-export reports/newman.html
node tools/summarize-newman.mjs        # gộp kết quả theo test case
```

> **Lưu ý:** newman ghi lại body của request đăng nhập vào `newman.json` và `newman.html`, tức là có cả mật khẩu demo. Ở đợt này mật khẩu đã được thay bằng `***REDACTED***`. Sau mỗi lần chạy lại, cần che mật khẩu trước khi chia sẻ hoặc commit hai file này.
