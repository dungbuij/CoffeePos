-- Dữ liệu mẫu: menu khớp với wireframe. Tài khoản nhân viên tạo riêng (cần hash mật khẩu).

INSERT INTO size_surcharges (size, surcharge) VALUES
  ('S', 0), ('M', 0), ('L', 6000);

INSERT INTO categories (name, sort_order) VALUES
  ('Cà phê', 1), ('Trà', 2), ('Đá xay', 3), ('Bánh', 4);

INSERT INTO products (category_id, name, base_price, is_available) VALUES
  ((SELECT id FROM categories WHERE name = 'Cà phê'), 'Cà phê đen',    25000, TRUE),
  ((SELECT id FROM categories WHERE name = 'Cà phê'), 'Cà phê sữa',    29000, TRUE),
  ((SELECT id FROM categories WHERE name = 'Cà phê'), 'Bạc xỉu',       32000, TRUE),
  ((SELECT id FROM categories WHERE name = 'Cà phê'), 'Cold brew',     45000, TRUE),
  ((SELECT id FROM categories WHERE name = 'Trà'),    'Trà đào',       39000, TRUE),
  ((SELECT id FROM categories WHERE name = 'Trà'),    'Trà sen vàng',  42000, FALSE),
  ((SELECT id FROM categories WHERE name = 'Đá xay'), 'Matcha đá xay', 49000, TRUE),
  ((SELECT id FROM categories WHERE name = 'Bánh'),   'Croissant',     35000, TRUE);
