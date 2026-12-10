# Database schema (dự kiến)

```
users        (id, name, username, password_hash, role[admin|cashier], created_at)
categories   (id, name, sort_order)
products     (id, category_id, name, image_url, status[available|sold_out])
product_sizes(id, product_id, size[S|M|L], price)          -- price: integer VND
toppings     (id, name, price, status)
orders       (id, code, type[dine_in|takeaway], table_no, status, subtotal,
              discount, vat, total, cashier_id, created_at, paid_at)
order_items  (id, order_id, product_id, size, quantity, unit_price, note)
order_item_toppings (order_item_id, topping_id, price)
payments     (id, order_id, method[cash|transfer], amount, change, created_at)
audit_logs   (id, user_id, action, entity, entity_id, reason, created_at)
```

## Ghi chú
- `unit_price` / `price` trong order_items lưu **giá tại thời điểm bán** (không join lại bảng products).
- Mọi cột tiền là integer.
