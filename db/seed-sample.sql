-- ============================================================
-- CoffeePOS — Dữ liệu mẫu cho các bảng: users, product_price_history, orders, order_items
-- Chạy SAU schema.sql + seed.sql. Chỉ chạy được khi users và orders đang trống (không ghi trùng).
--   psql ... -v demo_password='MatKhauDemo' -f seed-sample.sql
-- Mật khẩu demo của mọi tài khoản = biến demo_password, lưu dạng bcrypt (pgcrypto).
-- ============================================================
\set ON_ERROR_STOP 1
SET client_min_messages = notice;
SET TIME ZONE 'Asia/Ho_Chi_Minh';

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- trusted extension (PG13+): chủ DB tự tạo được
SELECT set_config('seed.demo_password', :'demo_password', true) IS NOT NULL AS da_nhan_mat_khau;

DO $$
DECLARE
  -- Trọng số đơn theo giờ (6h → 21h), cao điểm 7h–9h
  hour_pool INT[];
  cashier_ids BIGINT[];
  admin_id BIGINT;
  d DATE;
  day_offset INT;
  n_orders INT;
  rec RECORD;
  v_order_id BIGINT;
  n_items INT;
  v_total INT;
  v_channel sales_channel;
  r DOUBLE PRECISION;
  prod RECORD;
  v_size drink_size;
  v_qty INT;
  v_unit INT;
  pw TEXT := current_setting('seed.demo_password');
BEGIN
  IF EXISTS (SELECT 1 FROM users) OR EXISTS (SELECT 1 FROM orders) THEN
    RAISE EXCEPTION 'users/orders đã có dữ liệu — dừng để không ghi trùng';
  END IF;
  IF length(pw) < 8 THEN
    RAISE EXCEPTION 'demo_password phải dài ít nhất 8 ký tự';
  END IF;

  PERFORM setseed(0.2026);   -- chạy lại trên DB trống cho ra cùng bộ dữ liệu

  -- ---------- Nhân viên: 1 chủ quán, 1 quản lý, 3 thu ngân, 3 pha chế ----------
  INSERT INTO users (username, full_name, password_hash, role) VALUES
    ('an.admin',  'Nguyễn Văn An',  crypt(pw, gen_salt('bf', 10)), 'admin'),
    ('hoa.ql',    'Trần Thị Hoa',   crypt(pw, gen_salt('bf', 10)), 'manager'),
    ('lan.tn',    'Lê Thị Lan',     crypt(pw, gen_salt('bf', 10)), 'cashier'),
    ('tuan.tn',   'Phạm Minh Tuấn', crypt(pw, gen_salt('bf', 10)), 'cashier'),
    ('mai.tn',    'Võ Ngọc Mai',    crypt(pw, gen_salt('bf', 10)), 'cashier'),
    ('minh.pc',   'Đỗ Quang Minh',  crypt(pw, gen_salt('bf', 10)), 'barista'),
    ('khoa.pc',   'Bùi Đăng Khoa',  crypt(pw, gen_salt('bf', 10)), 'barista'),
    ('vy.pc',     'Huỳnh Tường Vy', crypt(pw, gen_salt('bf', 10)), 'barista');

  SELECT id INTO admin_id FROM users WHERE username = 'an.admin';
  SELECT array_agg(id ORDER BY id) INTO cashier_ids FROM users WHERE role = 'cashier';

  -- ---------- Lịch sử giá: các lần chủ quán đã sửa giá trước kỳ dữ liệu đơn ----------
  -- Giá mới (new_price) khớp giá hiện tại trong products.
  INSERT INTO product_price_history (product_id, old_price, new_price, changed_by, changed_at)
  SELECT p.id, v.old_price, v.new_price, admin_id, v.changed_at::timestamptz
  FROM (VALUES
    ('Cà phê sữa', 27000, 29000, '2026-11-01 06:30'),
    ('Bạc xỉu',    30000, 32000, '2026-11-15 06:45'),
    ('Cold brew',  42000, 45000, '2026-11-20 07:00'),
    ('Trà đào',    37000, 39000, '2026-11-25 06:50')
  ) AS v(name, old_price, new_price, changed_at)
  JOIN products p ON p.name = v.name;

  -- ---------- Đơn hàng: 7 ngày trước + hôm nay (đến giờ hiện tại) ----------
  SELECT array_agg(h ORDER BY h) INTO hour_pool
  FROM (VALUES (6,4),(7,16),(8,19),(9,10),(10,6),(11,5),(12,5),(13,4),
               (14,5),(15,6),(16,6),(17,5),(18,4),(19,3),(20,3),(21,2)) AS w(h, weight),
       generate_series(1, weight);

  FOR day_offset IN 0..7 LOOP
    d := current_date - 7 + day_offset;
    -- ~150 đơn/ngày, cuối tuần đông hơn
    n_orders := 135 + floor(random() * 30)::INT
                + CASE WHEN extract(isodow FROM d) IN (6, 7) THEN 20 ELSE 0 END;

    FOR rec IN
      WITH t AS (
        SELECT (d + make_interval(
                  hours => hour_pool[1 + floor(random() * array_length(hour_pool, 1))::INT],
                  mins  => floor(random() * 60)::INT,
                  secs  => floor(random() * 60)::INT))::timestamp AS local_ts
        FROM generate_series(1, n_orders)
      )
      SELECT local_ts AT TIME ZONE 'Asia/Ho_Chi_Minh' AS ts,
             row_number() OVER (ORDER BY local_ts) AS seq
      FROM t
      WHERE local_ts AT TIME ZONE 'Asia/Ho_Chi_Minh' <= now()
      ORDER BY local_ts
    LOOP
      r := random();
      v_channel := CASE WHEN r < 0.66 THEN 'counter' WHEN r < 0.87 THEN 'grabfood' ELSE 'shopeefood' END;

      INSERT INTO orders (code, channel, cashier_id, counter_no, total, bar_status, bar_done_at, created_at)
      VALUES (
        'CP-' || to_char(d, 'YYYYMMDD') || '-' || lpad(rec.seq::TEXT, 4, '0'),
        v_channel,
        cashier_ids[1 + floor(random() * array_length(cashier_ids, 1))::INT],
        1 + floor(random() * 2)::INT,
        1,                                            -- tạm, cập nhật sau khi có món
        CASE WHEN rec.ts > now() - interval '15 minutes' THEN 'pending' ELSE 'done' END::bar_status,
        CASE WHEN rec.ts > now() - interval '15 minutes' THEN NULL
             ELSE rec.ts + make_interval(mins => 3 + floor(random() * 10)::INT) END,
        rec.ts)
      RETURNING id INTO v_order_id;

      -- 1 món 50%, 2 món 30%, 3 món 15%, 4 món 5%
      r := random();
      n_items := CASE WHEN r < 0.50 THEN 1 WHEN r < 0.80 THEN 2 WHEN r < 0.95 THEN 3 ELSE 4 END;
      v_total := 0;

      FOR prod IN
        SELECT pr.id, pr.name, pr.base_price, c.name AS category
        FROM products pr JOIN categories c ON c.id = pr.category_id
        WHERE pr.is_available
        ORDER BY random()
        LIMIT n_items
      LOOP
        r := random();
        v_size := CASE WHEN prod.category = 'Bánh' THEN 'M'      -- bánh không có size
                       WHEN r < 0.20 THEN 'S' WHEN r < 0.72 THEN 'M' ELSE 'L' END;
        r := random();
        v_qty := CASE WHEN r < 0.75 THEN 1 WHEN r < 0.93 THEN 2 ELSE 3 END;
        SELECT prod.base_price + s.surcharge INTO v_unit FROM size_surcharges s WHERE s.size = v_size;

        INSERT INTO order_items (order_id, product_id, product_name, size, qty, unit_price, line_total)
        VALUES (v_order_id, prod.id, prod.name, v_size, v_qty, v_unit, v_unit * v_qty);
        v_total := v_total + v_unit * v_qty;
      END LOOP;

      UPDATE orders SET total = v_total WHERE id = v_order_id;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'Đã tạo % nhân viên, % lần đổi giá, % đơn, % dòng món',
    (SELECT count(*) FROM users), (SELECT count(*) FROM product_price_history),
    (SELECT count(*) FROM orders), (SELECT count(*) FROM order_items);
END;
$$;

COMMIT;   -- constraint trigger (≥1 món, tổng = tổng dòng) kiểm tra tại đây
