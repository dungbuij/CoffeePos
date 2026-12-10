# CoffeePOS — Phân hệ Bán hàng

Phần mềm bán hàng cho quán cà phê. Bài này tập trung vào **màn bán hàng (`checkout.html`)** và **API tạo đơn (`POST /api/orders`)**: đây là nơi có nhiều dòng tiền đi qua nhất nhưng hiện chưa có test tự động.

| Hạng mục | Hiện trạng |
|---|---|
| Quy mô | ~150 đơn/ngày, cao điểm 7h–9h; 2 quầy thu ngân; có đơn GrabFood, ShopeeFood |
| Nhân sự | 1 chủ quán, 1 quản lý, 3 thu ngân, 3 pha chế |
| Công nghệ | Node.js 22 + `node:sqlite`, giao diện HTML + Bootstrap |
| Mã nguồn | `coffee-pos-node` |
| Triển khai | Vercel qua `api/index.js`, có `/api/health` |

## Sơ đồ Use Case

File: [docs/usecase/usecase-ban-hang.puml](docs/usecase/usecase-ban-hang.puml)

Cách xem: trong VS Code, cài extension **PlantUML** (jebbs.plantuml) rồi bấm `Alt + D`, hoặc dán nội dung file vào https://www.plantuml.com/plantuml.

### Tác nhân
| Tác nhân | Use case |
|---|---|
| Nhân viên (trừu tượng) | Đăng nhập |
| Thu ngân | Tạo đơn & thanh toán, In hóa đơn |
| Pha chế | Xem đơn cần pha, Đánh dấu đơn đã pha xong |
| Quản lý | Mọi quyền của Thu ngân + Xem lịch sử đơn & doanh thu |
| Chủ quán (admin) | Mọi quyền của Quản lý + Thêm món, Sửa giá |
| Máy in hóa đơn (tác nhân phụ) | Nhận lệnh in hóa đơn |

Use case **Tạo đơn & thanh toán** gồm (`<<include>>`) các bước: chọn món, chọn size và số lượng, xác thực đăng nhập, kiểm tra hợp lệ, tính tổng theo giá trong CSDL, lưu đơn và in hóa đơn. **Chọn kênh bán** là bước tuỳ chọn mở rộng (`<<extend>>`) cho use case này.

## Luật bán hàng
1. Giá bán lấy từ màn Sản phẩm; chỉ admin được sửa.
2. Mỗi món được đặt 1–50 ly trong một đơn.
3. Mỗi đơn phải có ít nhất một món.
4. Chỉ nhân viên đã đăng nhập mới tạo được đơn.
5. *(Thay đổi giữa chừng)* Size L cộng thêm 6.000đ vào giá.

## Lỗi đã biết trong `server.js`
| # | Lỗi | Vi phạm luật | Use case bị ảnh hưởng |
|---|---|---|---|
| 1 | `POST /api/orders` không gọi `authorize()` | Luật 4 | Xác thực phiên đăng nhập |
| 2 | `qty` âm vẫn trả `201` (integration test buổi 6 đã phát hiện) | Luật 2 | Kiểm tra hợp lệ đơn |
| 3 | Tổng tiền tính bằng `price` do trình duyệt gửi lên | Luật 1 | Tính tổng tiền |

## Giả định cho sơ đồ use case
Đề bài không nêu những điểm dưới đây, nên nhóm tự đặt giả định:

1. **Quản lý**: đề không mô tả quyền. Giả định quản lý làm được mọi việc của thu ngân và xem thêm lịch sử đơn & doanh thu, nhưng **không** được sửa giá hay thêm món (đề nói *chỉ admin* được sửa giá).
2. **Chủ quán kế thừa Quản lý**: chủ quán có toàn quyền, kể cả bán hàng.
3. **Đơn GrabFood/ShopeeFood**: giả định **chưa có tích hợp API**. Thu ngân nhập lại đơn trên `checkout.html` và chọn kênh bán, nên GrabFood/ShopeeFood không được vẽ thành tác nhân. Giá dùng chung bảng giá của quán.
4. **Thanh toán**: đề chỉ nói "Bấm Thanh toán → POST /api/orders", nên giả định tạo đơn và thanh toán diễn ra trong cùng một bước. Hệ thống không xử lý tiền mặt/chuyển khoản, không có đơn nháp và không có huỷ/hoàn tiền.
5. **In hóa đơn**: mỗi đơn thành công đều in hóa đơn mã `CP-...`. Thu ngân cũng có thể mở lại `receipt.html` để in lại.
6. **Pha chế**: ngoài "nhận đơn ở màn quầy pha", giả định pha chế còn đánh dấu được đơn đã pha xong. Màn quầy pha cũng yêu cầu đăng nhập.
7. **Số lượng**: `qty` phải là **số nguyên** từ 1 đến 50. Số thập phân, số âm, 0 và chuỗi đều bị từ chối với mã `400`.
8. **Size**: có S, M, L. S và M lấy giá gốc; L lấy giá gốc + 6.000đ. Phụ thu này áp **ở server**.
9. **Kiểm tra sức khỏe** (`/api/health`) và **CI chặn code lỗi** là việc của đội kỹ thuật và hạ tầng, không phải chức năng nghiệp vụ, nên không vẽ thành use case.

## Phác thảo giao diện (wireframe)

File: [docs/wireframes/coffeepos-wireframes.drawio](docs/wireframes/coffeepos-wireframes.drawio). Mở bằng https://app.diagrams.net, draw.io Desktop, hoặc extension **Draw.io Integration** (hediet.vscode-drawio) trong VS Code. Mỗi màn hình nằm ở một trang (tab dưới cùng):

| Trang | Màn hình | Use case |
|---|---|---|
| 0 | Sơ đồ điều hướng + ma trận UC ↔ màn hình | — |
| 1 | `login.html` | Đăng nhập |
| 2 | `checkout.html` | Chọn món, Chọn size & số lượng, Chọn kênh bán, Tạo đơn & thanh toán |
| 3 | `receipt.html` | In hóa đơn CP-... |
| 4 | `bar.html` | Xem đơn cần pha, Đánh dấu đã pha xong |
| 5 | `history.html` | Xem lịch sử đơn & doanh thu (lọc kỳ, chỉ số, biểu đồ theo giờ/kênh, top món, xuất Excel), In lại |
| 6 | `products.html` | Thêm món, Sửa giá món |

Kích thước khung là 1280×800 (tablet nằm ngang / desktop). Ghi chú màu vàng bên phải mỗi trang giải thích use case, luật và giả định của phần tử được trỏ tới.

### Giả định thêm cho giao diện
10. Món mới thêm vào đơn mặc định **size M, qty 1**. Nút − và + bị mờ khi qty đạt giới hạn 1 hoặc 50.
11. Khi gọi `POST /api/orders`, trình duyệt gửi `{productId, size, qty, channel}` và **không gửi `price`**. Tổng tiền hiển thị trên màn bán hàng chỉ để tham khảo; hóa đơn in tổng do server trả về.
12. Mã đơn có định dạng `CP-YYYYMMDD-NNNN`. Hóa đơn khổ giấy 80mm.
13. Màn quầy pha tự làm mới 10 giây/lần. Đơn chờ quá 10 phút có viền đỏ. Pha chế có nút **Hoàn tác** khi lỡ đánh dấu xong nhầm.
14. Màn quầy pha phân biệt kênh bán bằng màu: Tại quầy màu nâu, GrabFood màu xanh, ShopeeFood màu cam.
15. Màn bán hàng có nút "In lại đơn trước" để thu ngân in lại hóa đơn vừa bán. Màn "Lịch sử & Doanh thu" có nút In lại cho mọi đơn.
16. Giá size L **không nhập tay**: màn Sản phẩm luôn hiển thị giá L = giá gốc + 6.000đ. Giá mới chỉ áp dụng cho đơn tạo sau khi lưu.
17. Gõ thẳng URL vào trang không đủ quyền thì nhận trang 403. Menu chỉ hiện những mục hợp với vai trò.
18. Màn "Lịch sử & Doanh thu": bộ lọc kỳ (Hôm nay, Hôm qua, 7 ngày, Tháng này hoặc khoảng ngày tuỳ chọn) áp dụng cho cả trang. Chỉ số so sánh với kỳ liền trước cùng độ dài. Top món tính theo số ly, gộp mọi size. Có nút xuất Excel/CSV theo bộ lọc. Đề không có huỷ hay hoàn tiền nên doanh thu = tổng tiền mọi đơn đã lưu.

## Cơ sở dữ liệu PostgreSQL (VPS)

| File | Nội dung |
|---|---|
| [db/schema.sql](db/schema.sql) | Bảng, enum, ràng buộc luật nghiệp vụ, trigger |
| [db/seed.sql](db/seed.sql) | Danh mục, 8 món mẫu, phụ thu size (L = +6.000đ) |
| [db/seed-sample.sql](db/seed-sample.sql) | Dữ liệu mẫu: 8 nhân viên (mật khẩu bcrypt), 4 lần đổi giá, ~150 đơn/ngày trong 7 ngày + hôm nay. Chỉ chạy khi `users` và `orders` còn trống. Mật khẩu demo truyền vào qua `-v demo_password=...` |
| [db/setup-vps.sh](db/setup-vps.sh) | Cài PostgreSQL trên Ubuntu/Debian, tạo user `coffeepos_app` + DB `coffeepos`. Chạy lại nhiều lần vẫn an toàn |
| [db/migrations/](db/migrations/) | Thay đổi schema cho DB đã tạo từ trước, chạy theo số thứ tự, chạy lại nhiều lần vẫn an toàn. DB mới tạo từ `schema.sql` đã có sẵn các thay đổi này. Ví dụ `001_revoked_tokens.sql` thêm bảng lưu token đã đăng xuất |

DB tự chặn các lỗi đã biết trong `server.js`, ngay cả khi code quên kiểm tra:
- `qty` phải nằm trong khoảng 1–50 (`CHECK`).
- `cashier_id` bắt buộc phải có.
- Đơn phải có ít nhất 1 món, và `total` phải bằng tổng các dòng (constraint trigger kiểm tra lúc COMMIT).
- Mỗi lần sửa giá được tự ghi vào `product_price_history`.

PostgreSQL **chỉ lắng nghe `127.0.0.1`** trên VPS, không mở cổng 5432 ra Internet. Máy dev kết nối qua **SSH tunnel**.

### Triển khai (chạy trong terminal Git Bash tại thư mục dự án)
```bash
# 1. Cài SSH key cho máy này lên VPS (nhập mật khẩu root 1 lần). Key đã được tạo sẵn ở ~/.ssh/coffeepos_vps
cat ~/.ssh/coffeepos_vps.pub | ssh root@160.30.44.17 "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"

# 2. Đưa thư mục db lên VPS và chạy cài đặt (không cần mật khẩu nữa)
scp -i ~/.ssh/coffeepos_vps -r db root@160.30.44.17:/tmp/coffeepos-db
ssh -i ~/.ssh/coffeepos_vps root@160.30.44.17 "bash /tmp/coffeepos-db/setup-vps.sh"
```
Script in ra mật khẩu của `coffeepos_app` và lưu vào `/root/coffeepos-db.env` trên VPS.

### Xem DB trong VS Code (extension Database Client)
1. Mở thanh bên **Database** → **+** → chọn **PostgreSQL**.
2. Tab **Main**: Host `127.0.0.1`, Port `5432`, Username `coffeepos_app`, Password lấy từ `/root/coffeepos-db.env` trên VPS, Database `coffeepos`.
3. Tab **SSH Tunnel**: bật lên rồi điền Host `160.30.44.17`, Port `22`, Username `root`, Type `Private Key`, Private Key Path `C:\Users\HP\.ssh\coffeepos_vps`.
4. Bấm **Connect**.

### Kết nối từ app khi chạy local
Xem mục [Chạy ứng dụng](#chạy-ứng-dụng-web--api). App kết nối DB qua tunnel ở cổng local **15432**. Không dùng 5433 vì Docker/WSL đã chiếm cổng này, và cũng không dùng 55432 vì nó nằm trong dải cổng Windows giữ riêng.

### Bảo mật
- Đã làm:
  - tắt SSH đăng nhập bằng mật khẩu, chỉ cho dùng key `~/.ssh/coffeepos_vps`;
  - cài fail2ban.
- Nên làm thêm:
  - đổi mật khẩu root bằng `passwd`, vì mật khẩu cũ đã bị gõ dạng văn bản trong chat;
  - tạo user riêng thay cho `root`;
  - bật `ufw`, chỉ mở cổng 22 (thêm 80/443 nếu triển khai web).

## Chạy ứng dụng (web + API)

| Thành phần | Thư mục | Cổng | Ghi chú |
|---|---|---|---|
| SSH tunnel tới PostgreSQL | — | 15432 | DB chỉ nghe 127.0.0.1 trên VPS |
| API (Express) | `server/` | 4100 | Không dùng 4000 vì máy dev đã có app khác chạy |
| Web (Next.js) | `web/` | 3100 | Gọi `/api/*`. Next.js chuyển tiếp sang `API_URL` (mặc định `http://localhost:4100`) |

Mở 3 terminal Git Bash tại thư mục dự án:
```bash
# 1. Tunnel tới DB (để terminal này chạy suốt)
ssh -i ~/.ssh/coffeepos_vps -N -L 15432:127.0.0.1:5432 root@160.30.44.17

# 2. API: copy server/env.example thành server/.env rồi điền DB_PASS và JWT_SECRET
cd server && npm install && npm run dev

# 3. Web
cd web && npm install && npm run dev      # bản build: npm run build && npm start
```
Sau đó mở http://localhost:3100.

**Tài liệu API (Swagger):** http://localhost:4100/api/docs/
- Gọi `POST /api/auth/login` bằng nút *Try it out* để đăng nhập, rồi thử các API khác.
- Ở production, trang này chỉ bật khi đặt `API_DOCS=true`.

**Tài khoản demo:**
- Tất cả dùng chung một mật khẩu, lưu ở biến `DEMO_PASS` trong `/root/coffeepos-db.env` trên VPS.
- Mật khẩu không được ghi vào repo.

| Vai trò | Tài khoản | Màn hình |
|---|---|---|
| Chủ quán (admin) | `an.admin` | Bán hàng, Lịch sử & Doanh thu, Sản phẩm |
| Quản lý | `hoa.ql` | Bán hàng, Lịch sử & Doanh thu |
| Thu ngân | `lan.tn`, `tuan.tn`, `mai.tn` | Bán hàng |
| Pha chế | `minh.pc`, `khoa.pc`, `vy.pc` | Quầy pha chế |

**Kiểm thử:**
- Server: `cd server && npm test` chạy unit test cho phần tính tiền và phân quyền.
- Web: `npm run typecheck && npm run lint`.

**Các lỗi cũ của `server.js` đã sửa trong `server/`:**
1. Mọi endpoint đều kiểm tra đăng nhập và quyền.
2. `qty` ngoài khoảng 1–50 (kể cả số âm) bị trả 400. Tổng một món cộng mọi size cũng không được quá 50.
3. Giá luôn lấy từ DB, bỏ qua `price`/`total` client gửi lên.

Chi tiết endpoint: [.claude/docs/api-spec.md](.claude/docs/api-spec.md). Luật nghiệp vụ: [.claude/docs/business-rules.md](.claude/docs/business-rules.md).

## CI/CD (GitHub Actions)

- Mỗi pull request: chạy typecheck, lint, test và build cho cả server lẫn web.
- Push vào `main`: deploy lên VPS qua SSH. Web chạy sau nginx (http://160.30.44.17:8080, vì cổng 80 đã có app khác), API chỉ nghe 127.0.0.1. Nếu bản mới không khởi động được thì tự quay về bản trước.
- Thiết lập VPS và secrets: [deploy/README.md](deploy/README.md).

## Trả lời câu hỏi của chủ quán
- **"Sửa giá xong làm sao biết không tính sai?"** Dùng unit/integration test cho use case *Tính tổng tiền*: test đọc giá từ CSDL, test size L cộng 6.000đ, và test server bỏ qua `price` do client gửi lên. Sau mỗi lần sửa giá hoặc sửa code chỉ cần chạy lại `npm test`.
- **"Có cách nào chặn code lỗi trước khi lên máy bán hàng không?"** Có. Cho CI (vd. GitHub Actions) chạy `npm test` ở mỗi lần push hoặc mở PR, và chỉ deploy lên Vercel khi test pass. Sau khi deploy, gọi `/api/health` để kiểm tra lại.
