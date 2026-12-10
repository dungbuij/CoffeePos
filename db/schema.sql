-- ============================================================
-- CoffeePOS — PostgreSQL schema (phân hệ Bán hàng)
-- Luật nghiệp vụ được ép ngay ở tầng DB bằng CHECK để chặn lỗi
-- kể cả khi server.js quên validate (xem README: "Lỗi đã biết").
-- Mọi cột tiền: INTEGER, đơn vị VND.
-- ============================================================

CREATE TYPE user_role     AS ENUM ('cashier', 'manager', 'admin', 'barista');
CREATE TYPE sales_channel AS ENUM ('counter', 'grabfood', 'shopeefood');
CREATE TYPE drink_size    AS ENUM ('S', 'M', 'L');
CREATE TYPE bar_status    AS ENUM ('pending', 'done');

-- ---------- Nhân viên ----------
CREATE TABLE users (
  id            BIGSERIAL PRIMARY KEY,
  username      TEXT        NOT NULL UNIQUE,
  full_name     TEXT        NOT NULL,
  password_hash TEXT        NOT NULL,              -- bcrypt/argon2, không lưu plain text
  role          user_role   NOT NULL,
  is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Menu ----------
CREATE TABLE categories (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  sort_order INT  NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id           SERIAL PRIMARY KEY,
  category_id  INT         NOT NULL REFERENCES categories(id),
  name         TEXT        NOT NULL UNIQUE,
  base_price   INTEGER     NOT NULL CHECK (base_price > 0),  -- giá size S/M
  is_available BOOLEAN     NOT NULL DEFAULT TRUE,
  image_url    TEXT,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by   BIGINT      REFERENCES users(id)
);

-- Phụ thu theo size: đổi luật (vd. "L +6.000đ") chỉ cần sửa dữ liệu, không sửa code.
CREATE TABLE size_surcharges (
  size      drink_size PRIMARY KEY,
  surcharge INTEGER    NOT NULL CHECK (surcharge >= 0)
);

-- Lịch sử giá: trả lời câu hỏi "sửa giá xong làm sao biết không tính sai?"
CREATE TABLE product_price_history (
  id         BIGSERIAL PRIMARY KEY,
  product_id INT         NOT NULL REFERENCES products(id),
  old_price  INTEGER     NOT NULL,
  new_price  INTEGER     NOT NULL,
  changed_by BIGINT      REFERENCES users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE FUNCTION log_price_change() RETURNS trigger AS $$
BEGIN
  IF NEW.base_price <> OLD.base_price THEN
    INSERT INTO product_price_history (product_id, old_price, new_price, changed_by)
    VALUES (OLD.id, OLD.base_price, NEW.base_price, NEW.updated_by);
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_products_price_history
BEFORE UPDATE OF base_price ON products
FOR EACH ROW EXECUTE FUNCTION log_price_change();

-- ---------- Đơn hàng ----------
CREATE TABLE orders (
  id          BIGSERIAL PRIMARY KEY,
  code        TEXT          NOT NULL UNIQUE CHECK (code ~ '^CP-[0-9]{8}-[0-9]{4}$'),
  channel     sales_channel NOT NULL DEFAULT 'counter',
  cashier_id  BIGINT        NOT NULL REFERENCES users(id),   -- luật: chỉ nhân viên đã đăng nhập
  counter_no  SMALLINT      NOT NULL CHECK (counter_no IN (1, 2)),
  total       INTEGER       NOT NULL CHECK (total > 0),
  bar_status  bar_status    NOT NULL DEFAULT 'pending',
  bar_done_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  id           BIGSERIAL PRIMARY KEY,
  order_id     BIGINT     NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INT        NOT NULL REFERENCES products(id),
  product_name TEXT       NOT NULL,                              -- tên tại thời điểm bán
  size         drink_size NOT NULL,
  qty          INTEGER    NOT NULL CHECK (qty BETWEEN 1 AND 50),  -- luật: 1–50 ly/món
  unit_price   INTEGER    NOT NULL CHECK (unit_price > 0),        -- giá server tính, gồm phụ thu size
  line_total   INTEGER    NOT NULL,
  CHECK (line_total = unit_price * qty)
);

-- Luật "đơn có ít nhất một món" + "tổng = tổng các dòng": kiểm tra lúc COMMIT.
CREATE FUNCTION check_order_consistency() RETURNS trigger AS $$
DECLARE
  oid BIGINT := COALESCE(NEW.id, OLD.id);
  n   INT;
  s   BIGINT;
  t   INTEGER;
BEGIN
  IF TG_TABLE_NAME = 'order_items' THEN
    oid := COALESCE(NEW.order_id, OLD.order_id);
  END IF;
  SELECT total INTO t FROM orders WHERE id = oid;
  IF NOT FOUND THEN RETURN NULL; END IF;               -- đơn đã bị xoá
  SELECT count(*), COALESCE(sum(line_total), 0) INTO n, s FROM order_items WHERE order_id = oid;
  IF n = 0 THEN
    RAISE EXCEPTION 'Đơn % phải có ít nhất một món', oid;
  END IF;
  IF s <> t THEN
    RAISE EXCEPTION 'Tổng đơn % (%) khác tổng các dòng (%)', oid, t, s;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_orders_consistency
AFTER INSERT OR UPDATE ON orders
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_order_consistency();

CREATE CONSTRAINT TRIGGER trg_order_items_consistency
AFTER INSERT OR UPDATE OR DELETE ON order_items
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_order_consistency();

CREATE INDEX idx_orders_created_at  ON orders (created_at);
CREATE INDEX idx_orders_bar_pending ON orders (created_at) WHERE bar_status = 'pending';
CREATE INDEX idx_order_items_order  ON order_items (order_id);

-- ---------- Phiên đăng nhập ----------
-- Token đã đăng xuất, giữ tới lúc hết hạn (db/migrations/001_revoked_tokens.sql).
CREATE TABLE revoked_tokens (
  jti        UUID PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_revoked_tokens_expires ON revoked_tokens (expires_at);
