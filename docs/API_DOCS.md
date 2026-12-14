# SieuthiViet — Partner API Documentation (Dành cho NutriChef & Tích hợp Vận chuyển)

Tài liệu mô tả các API của **Siêu Thị Việt (SieuthiViet)** để hệ thống **NutriChef** (và agent/developer bên NutriChef) tích hợp: lấy danh sách sản phẩm, tính giá dự kiến, tạo đơn đi chợ hộ, theo dõi trạng thái đơn & vận chuyển, và lấy hóa đơn điện tử.

---

## 1. Thông tin kết nối chung

- **Base URL (sau khi deploy Render)**: `https://<ten-service-cua-ban>.onrender.com`
- **Local dev**: `http://127.0.0.1:8000`
- **Content-Type**: `application/json; charset=utf-8`
- **CORS**: Đã bật (`Access-Control-Allow-Origin: *`, hỗ trợ `GET, POST, PUT, DELETE, OPTIONS`).
- **Xác thực Partner API**: Hiện tại mở công khai cho môi trường Demo (không cần Bearer Token).

### Kiểm tra kết nối (`GET /api/health`)
```http
GET /api/health
```
**Response `200 OK`**:
```json
{
  "status": "ok",
  "db": "mongodb",
  "database": "sieuthiviet"
}
```

---

## 2. Lấy danh sách sản phẩm (`GET /api/products`)

Dùng để đồng bộ catalog hoặc tìm kiếm nguyên liệu từ siêu thị.

**Query params (tùy chọn)**:
- `q`: Từ khóa tìm kiếm theo tên, keywords, mô tả.
- `type`: Lọc theo nhóm (`MEAT`, `VEGETABLE`, `SPICE`, `FRUIT`, `STARCH`, `OTHER`).
- `common`: `1` để chỉ lấy sản phẩm phổ biến.
- `sort`: `featured` (mặc định) | `price_asc` | `price_desc` | `name_asc`.

**Ví dụ**:
```http
GET /api/products?q=thit&type=MEAT
```

**Response `200 OK`**:
```json
{
  "products": [
    {
      "product_id": 1,
      "sku": "SV-0001",
      "name": "Thịt ba chỉ heo",
      "type": "MEAT",
      "unit": "500g",
      "price": 75000,
      "stock": 40,
      "status": "ACTIVE",
      "is_common": true,
      "image_url": "..."
    }
  ]
}
```

---

## 3. Tính báo giá dự kiến (`POST /api/partner/quote`)

Dùng trước khi khách bấm đặt hàng trên NutriChef để hiển thị tiền hàng dự kiến, phí ship dự kiến, giảm giá và cảnh báo tồn kho.

**Request Body**:
- `items` *(bắt buộc)*: Danh sách sản phẩm gồm `product_id` (hoặc `sku`) và `quantity`.
- `distance_km` *(tùy chọn, mặc định `3.5`)*: Khoảng cách giao hàng dự kiến (km).
- `promo_code` *(tùy chọn)*: Mã khuyến mãi (nếu có).

```json
{
  "items": [
    { "product_id": 1, "quantity": 2 },
    { "sku": "SV-0005", "quantity": 1 }
  ],
  "distance_km": 4.2,
  "promo_code": ""
}
```

**Response `200 OK`**:
```json
{
  "quote": {
    "items": [
      {
        "order_item_id": 1,
        "product_id": 1,
        "sku": "SV-0001",
        "product_name": "Thịt ba chỉ heo",
        "unit": "500g",
        "unit_price": 75000,
        "requested_qty": 2,
        "quantity": 2,
        "stock_available": 40,
        "line_total": 150000,
        "checked": false
      }
    ],
    "distance_km": 4.2,
    "promo_code": "",
    "discount_amount": 0,
    "estimated_subtotal": 150000,
    "estimated_shipping_fee": 18000,
    "estimated_total": 168000,
    "free_ship_threshold": 300000,
    "warnings": []
  }
}
```

---

## 4. Tạo đơn hàng đi chợ hộ (`POST /api/partner/orders`)

Khi người dùng xác nhận đặt hàng trên NutriChef, gọi endpoint này để đẩy đơn sang Siêu Thị Việt. Hệ thống tự động lưu đơn vào MongoDB (`db.orders`) ở trạng thái `PENDING_CHECK` và **tự động sinh hóa đơn tạm tính** trong `db.invoices`.

**Request Body**:
- `items` *(bắt buộc)*: Danh sách `{ "product_id" | "sku", "quantity" }`.
- `recipient_name` *(bắt buộc, >= 2 ký tự)*: Tên người nhận.
- `phone` *(bắt buộc, >= 8 ký tự)*: SĐT người nhận.
- `shipping_address` *(bắt buộc, >= 5 ký tự)*: Địa chỉ giao hàng.
- `external_order_code` *(tùy chọn)*: Mã đơn bên NutriChef (nếu bỏ trống hệ thống tự sinh `NC-YYMMDD-XXX`).
- `source` *(tùy chọn, mặc định `"NUTRICHEF"`)*: Nguồn đơn hàng.
- `user_email` *(tùy chọn)*: Email khách hàng.
- `distance_km` *(tùy chọn, mặc định `3.5`)*: Khoảng cách giao (km).
- `promo_code` *(tùy chọn)*: Mã giảm giá.
- `note` *(tùy chọn)*: Ghi chú cho siêu thị.

```json
{
  "source": "NUTRICHEF",
  "external_order_code": "NC-20261212-001",
  "recipient_name": "Nguyễn Văn A",
  "phone": "0901234567",
  "shipping_address": "120 Cầu Giấy, Hà Nội",
  "user_email": "khach@nutrichef.vn",
  "distance_km": 4.2,
  "promo_code": "",
  "note": "Chọn thịt tươi, giao trước 18h",
  "items": [
    { "product_id": 1, "quantity": 2 }
  ]
}
```

**Response `201 Created`**:
```json
{
  "order": {
    "order_id": 15,
    "invoice_id": 15,
    "invoice_code": "HD-261212-0015",
    "source": "NUTRICHEF",
    "external_order_code": "NC-20261212-001",
    "status": "PENDING_CHECK",
    "estimated_subtotal": 150000,
    "estimated_shipping_fee": 18000,
    "estimated_total": 168000,
    "confirmed_subtotal": 150000,
    "actual_shipping_fee": null,
    "total_amount": 168000,
    "carrier_code": "",
    "carrier_name": "",
    "tracking_code": "",
    "shipper": null,
    "timeline": [
      {
        "step": "PENDING_CHECK",
        "label": "Nhận đơn đi chợ hộ từ NUTRICHEF (NC-20261212-001)",
        "at": "2026-12-12 10:55:00",
        "note": "..."
      }
    ]
  },
  "invoice": {
    "invoice_id": 15,
    "invoice_code": "HD-261212-0015",
    "order_id": 15,
    "invoice_status": "PROVISIONAL",
    "payment_status": "UNPAID",
    "total_amount": 168000
  },
  "warnings": []
}
```

---

## 5. Lấy chi tiết đơn hàng & trạng thái vận chuyển (`GET /api/partner/orders/{order_id}`)

NutriChef dùng endpoint này để polling/đồng bộ trạng thái xử lý đơn tại siêu thị và thông tin vận chuyển.

```http
GET /api/partner/orders/15
```

**Response `200 OK`**: Trả về `{ "order": { ... } }` với đầy đủ thông tin sản phẩm, giá chốt, thông tin vận chuyển (`carrier_code`, `carrier_name`, `actual_shipping_fee`, `shipper`, `cod_collected`, `delivery_proof_url`) và `timeline`.

### Vòng đời trạng thái đơn & vận chuyển (`order.status`)
1. `PENDING_CHECK`: Mới nhận từ NutriChef, chờ nhân viên siêu thị kiểm kho.
2. `STORE_CONFIRMED`: Siêu thị đã kiểm kho, trừ tồn kho và **chốt tiền hàng (`confirmed_subtotal`)**.
3. `DISPATCHED_TO_CARRIER`: Siêu thị đã chuyển đơn cho đơn vị vận chuyển (`carrier_code`, `carrier_name`, `actual_shipping_fee`).
4. `FINDING_SHIPPER`: Đang tìm tài xế nhận đơn.
5. `SHIPPER_ASSIGNED`: Đã có tài xế nhận đơn (`order.shipper` có `name`, `phone`, `vehicle_plate`).
6. `SHIPPING`: Tài xế đã lấy hàng và đang giao.
7. `COMPLETED`: Giao thành công (có `completed_at`, `cod_collected`, `delivery_proof_url`).
8. `DELIVERY_FAILED`: Giao thất bại.
9. `CANCELLED`: Đơn đã bị hủy (hoàn tồn kho nếu đã trừ).

---

## 6. Cập nhật mã vận đơn & đồng bộ trạng thái giao hàng (`PUT` / `PATCH /api/partner/orders/{order_id}/shipping`)

Khi backend đối tác (ví dụ NutriChef) tạo vận đơn trên GHN hoặc nhận webhook cập nhật trạng thái từ GHN, gọi endpoint này để ghi **mã vận đơn (`tracking_code`)**, **hãng vận chuyển (`carrier_code`, `carrier_name`)** và **trạng thái giao hàng (`status`)** ngược về đơn hàng trên Siêu Thị Việt. Hóa đơn sẽ tự động đồng bộ theo.

```http
PUT /api/partner/orders/15/shipping
Content-Type: application/json
```
*(Hỗ trợ cả `PUT` và `PATCH`)*

**Body (các trường đều tùy chọn, cần ít nhất 1 trường):**
```json
{
  "carrier_code": "GHN",
  "carrier_name": "Giao Hàng Nhanh (GHN)",
  "tracking_code": "L8ABCD",
  "actual_shipping_fee": 22000,
  "status": "DISPATCHED_TO_CARRIER",
  "note": "Đã tạo vận đơn GHN"
}
```
- Nếu đơn đang ở `STORE_CONFIRMED` và đối tác gửi `tracking_code` / `carrier_code` mà không truyền `status`, hệ thống tự động chuyển đơn sang `DISPATCHED_TO_CARRIER`.
- Khi nhận webhook GHN đổi trạng thái (`SHIPPING`, `COMPLETED`, `DELIVERY_FAILED`, `CANCELLED`), đối tác gửi `{ "status": "...", "note": "..." }` (có thể kèm `shipper`, `cod_collected`, `delivery_proof_url`). Nếu chuyển sang `CANCELLED` và đơn đã trừ kho trước đó, hệ thống tự động hoàn tồn kho.

**Response `200 OK`**: Trả về `{ "order": { ... } }` đã cập nhật kèm `timeline`.

---

## 7. Lấy hóa đơn của đơn hàng (`GET /api/partner/orders/{order_id}/invoice`)

Lấy hóa đơn chi tiết theo `order_id`. Hóa đơn tự động đồng bộ mỗi khi đơn hàng thay đổi (từ tạm tính → chốt đơn → đã thanh toán / hủy).

```http
GET /api/partner/orders/15/invoice
```

**Response `200 OK`**:
```json
{
  "invoice": {
    "invoice_id": 15,
    "invoice_code": "HD-261212-0015",
    "order_id": 15,
    "external_order_code": "NC-20261212-001",
    "source": "NUTRICHEF",
    "order_status": "STORE_CONFIRMED",
    "invoice_status": "FINALIZED",
    "payment_status": "UNPAID",
    "payment_method": "COD",
    "seller": {
      "name": "Siêu Thị Việt",
      "tax_code": "0109998888",
      "address": "123 Nguyễn Trãi, Thanh Xuân, Hà Nội",
      "hotline": "1900 6868"
    },
    "buyer": {
      "name": "Nguyễn Văn A",
      "phone": "0901234567",
      "address": "120 Cầu Giấy, Hà Nội",
      "email": "khach@nutrichef.vn"
    },
    "items": [
      {
        "product_id": 1,
        "sku": "SV-0001",
        "product_name": "Thịt ba chỉ heo",
        "unit": "500g",
        "quantity": 2,
        "unit_price": 75000,
        "line_total": 150000
      }
    ],
    "subtotal": 150000,
    "shipping_fee": 18000,
    "discount_amount": 0,
    "promo_code": "",
    "total_amount": 168000,
    "note": "Chọn thịt tươi, giao trước 18h",
    "issued_by": "Đối tác NUTRICHEF",
    "created_at": "2026-12-12 10:55:00",
    "updated_at": "2026-12-12 10:56:10"
  }
}
```

### Ý nghĩa trạng thái hóa đơn
- `invoice_status`:
  - `PROVISIONAL`: Hóa đơn tạm tính (khi đơn mới tạo `PENDING_CHECK`).
  - `FINALIZED`: Hóa đơn đã chốt (khi siêu thị đã `STORE_CONFIRMED` hoặc đang giao/hoàn tất).
  - `CANCELLED`: Hóa đơn đã hủy.
- `payment_status`:
  - `UNPAID`: Chưa thanh toán.
  - `PAID`: Đã thanh toán (khi đơn `COMPLETED`).
  - `CANCELLED`: Đã hủy.

---

## 8. Hướng dẫn tích hợp với luồng Vận chuyển (NutriChef + GHN)

Tùy theo cách team bạn chia trách nhiệm vận chuyển:

- **Cách 1 — Dùng vận chuyển tích hợp sẵn trên Siêu Thị Việt (nhanh nhất cho demo)**:
  1. NutriChef gọi `POST /api/partner/quote` → hiển thị báo giá cho khách.
  2. NutriChef gọi `POST /api/partner/orders` → tạo đơn bên Siêu Thị Việt và nhận `order_id` + `invoice_code`.
  3. Nhân viên/Shipper thao tác trên web Siêu Thị Việt (`Kiểm tra & Xác nhận` → `Chuyển vận chuyển` → `Shipper nhận & giao`).
  4. NutriChef định kỳ gọi `GET /api/partner/orders/{order_id}` để cập nhật `status`, `shipper`, `timeline` và gọi `GET /api/partner/orders/{order_id}/invoice` để hiển thị hóa đơn cho khách.

- **Cách 2 — Backend NutriChef tự gọi GHN API (tính phí GHN, tạo đơn GHN, nhận webhook GHN)**:
  1. NutriChef gọi GHN API để tính phí ship thật, rồi truyền `distance_km` / thông tin người nhận khi gọi `POST /api/partner/orders`.
  2. Khi Siêu Thị Việt chuyển đơn sang `STORE_CONFIRMED` (đọc qua `GET /api/partner/orders/{order_id}`), Backend NutriChef kích hoạt tạo vận đơn trên GHN API (điểm lấy hàng là địa chỉ Siêu Thị Việt: `123 Nguyễn Trãi, Thanh Xuân, Hà Nội`).
  3. Ngay sau khi GHN trả về `order_code`, Backend NutriChef gọi `PUT /api/partner/orders/{order_id}/shipping` để ghi `tracking_code`, `carrier_code: "GHN"`, `carrier_name`, `actual_shipping_fee` vào đơn Siêu Thị Việt.
  4. Khi NutriChef nhận webhook từ GHN cập nhật tiến độ giao hàng, tiếp tục gọi `PUT /api/partner/orders/{order_id}/shipping` với `status` tương ứng (`SHIPPING`, `COMPLETED`, `DELIVERY_FAILED`, `CANCELLED`) để hai hệ thống luôn cùng một trạng thái.
