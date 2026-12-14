# Tài Liệu Chức Năng & Hướng Dẫn Demo App NutriChef

Tài liệu tổng hợp đầy đủ **kiến trúc hệ thống**, **phân quyền**, **kịch bản demo**, **chi tiết 19 chức năng**, **cơ chế bảo mật đa lớp** và **hệ thống gợi ý món ăn (Recommendation System)** dựa đúng theo source code hiện tại của dự án.

## Mục lục nhanh
1. [Tổng Quan Kiến Trúc & Phân Quyền](#1-tổng-quan-kiến-trúc--phân-quyền)
2. [Lộ Trình Demo Đề Xuất (7–10 Phút)](#2-lộ-trình-demo-đề-xuất-710-phút)
3. [Chi Tiết 19 Chức Năng Theo Phân Hệ (A → F)](#3-chi-tiết-19-chức-năng-theo-phân-hệ-a--f)
4. [Chuyên Sâu: Bảo Mật, Định Danh Thiết Bị & Quản Lý Phiên](#4-chuyên-sâu-bảo-mật-định-danh-thiết-bị--quản-lý-phiên)
5. [Chuyên Sâu: Hệ Thống Gợi Ý (Recommendation System)](#5-chuyên-sâu-hệ-thống-gợi-ý-recommendation-system)

---

## 1. Tổng Quan Kiến Trúc & Phân Quyền

### 1.1. Kiến trúc 3 tầng
- **Mobile App (`mobile-app/`, React Native / Expo):**
  - Giao diện người dùng (User & Admin), xử lý Camera/Audio/Local Notification.
  - Lưu trữ cục bộ giỏ đi chợ, trạng thái chuẩn bị nguyên liệu, giỏ hàng nháp và `auth.deviceId` trong `AsyncStorage`.
  - Mọi request đi qua `mobile-app/src/services/client.js` đều tự động đính kèm thông tin định danh thiết bị và tự động làm mới token khi hết hạn.
- **Backend API (`backend-api/`, Node.js / Express / Prisma / PostgreSQL):**
  - Xử lý toàn bộ nghiệp vụ: Xác thực & bảo mật đa lớp, Gợi ý món, Công thức, Mâm cơm, Lịch nấu ăn, Thành tựu, Thanh toán & Quản trị.
  - Kết nối các dịch vụ ngoài: **Cloudinary** (ảnh), **SMTP Email** (OTP), **SePay** (webhook thanh toán QR), **Siêu Thị Việt** (sản phẩm & chốt đơn đi chợ hộ), **GHN Staging** (tính phí ship, tạo vận đơn, webhook vận chuyển).
- **AI Service (`ai-service/`, Python / Flask):**
  - **Local (`ai-service/ai_services.py`):**
    - `POST /detect/image`: Nhận diện nguyên liệu từ ảnh bằng **YOLOv8n** (`yolov8n.pt`) và map sang danh sách nguyên liệu tiếng Việt trong DB.
    - `POST /detect/voice`: Nhận diện nguyên liệu từ giọng nói bằng **FFmpeg + Google SpeechRecognition (`vi-VN`)** và khớp theo bảng từ đồng nghĩa + whitelist DB (`/api/internal/all-ingredients`).
  - **Hosted AI (`nutrichef-ai-service.onrender.com`):** Cung cấp thêm endpoint nhận diện món ăn đã nấu `/detect/dish` (Backend forward qua `POST /api/ai/detect-dish`; App có cơ chế fallback gọi thẳng hosted AI nếu nhận mã 404).

### 1.2. Phân quyền & Giới hạn tính năng
| Vai trò | Phạm vi truy cập | Ghi chú giới hạn |
| :--- | :--- | :--- |
| **Khách (Guest)** | Chỉ xem **Trang chủ** (món nổi bật/trending) & mở **Chi tiết công thức** | Chạm vào các tính năng khác sẽ nhắc **Đăng nhập**. |
| **Thành viên (Free User)** | Dùng được 6 tab dưới + Menu tài khoản (Lịch nấu ăn, Sở thích, Thành tựu, Bảo mật) | - **Gợi ý món từ nguyên liệu:** Tối đa **3 lượt miễn phí/ngày** (`MAX_FREE_USAGE = 3`).<br>- Tab **Mâm cơm** & **Công thức (Đóng góp)** hiển thị vương miện và yêu cầu nâng cấp Premium. |
| **Thành viên VIP (Premium)** | Mở khóa **100%** tính năng người dùng | Không giới hạn lượt gợi ý AI, mở khóa **Gợi ý mâm cơm** & **Đóng góp công thức**. |
| **Quản trị viên (Admin)** | Thanh điều hướng dưới tự chuyển thành **5 tab Quản trị** | Tổng quan, Người dùng & Bảo mật, Công thức & Duyệt bài, Nguyên liệu, Giao dịch. |

---

## 2. Lộ Trình Demo Đề Xuất (7–10 Phút)

> **Chuẩn bị trước khi demo:**
> 1. **2 thiết bị** (hoặc 1 điện thoại thật + 1 máy ảo/web) để demo trực tiếp **Duyệt thiết bị mới** và **Thu hồi phiên từ xa**.
> 2. **Ảnh test AI:** 1 ảnh nguyên liệu (táo, cà chua, cà rốt, chuối, trứng...) và 1 ảnh món ăn đã nấu (Phở, Cơm tấm...).
> 3. **Tài khoản mẫu:** 1 tài khoản **Free**, 1 tài khoản **Premium** (hoặc demo quét VietQR) và 1 tài khoản **Admin**.

**Thứ tự demo mượt nhất:**
1. **Đăng nhập & Bảo mật tài khoản (1–2 phút):**
   Đăng nhập trên Máy A → đăng nhập cùng tài khoản trên Máy B để thấy popup **Phê duyệt đăng nhập mới** trên Máy A → bấm **Cho phép** → mở **Avatar → Bảo mật & Mật khẩu** xem danh sách thiết bị, cảnh báo bảo mật, QR 2FA và bấm **Đăng xuất** Máy B từ xa (Máy B tự văng về màn hình Khách ngay khi gọi API).
2. **Trang chủ & Quét ảnh món ăn (30 giây):**
   Lướt **Nổi bật tuần này**, thử lọc chip danh mục / gõ tìm kiếm không dấu → bấm icon **Camera** trong thanh tìm kiếm để nhận diện món ăn đã nấu → mở **Chi tiết công thức**.
3. **Gợi ý món từ nguyên liệu — Core AI (1–2 phút):**
   Vào tab **Gợi ý** → thử nhập bằng **Giọng nói** hoặc **Chụp ảnh** → kiểm tra/chỉnh sửa danh sách nguyên liệu ở Bước 2 → xem món phù hợp nhất (% khớp + nhãn cá nhân hóa) ở Bước 3.
4. **Chi tiết công thức & Chế độ nấu rảnh tay (1 phút):**
   Tích chuẩn bị nguyên liệu, đẩy món thiếu sang Giỏ đi chợ → tích đủ nguyên liệu để mở **Bắt đầu chế độ nấu từng bước** → bật **Nhạc nấu ăn thư giãn**, xem **Video hướng dẫn bước (YouTube)**, dùng đồng hồ đếm ngược → bấm **Hoàn thành** ở bước cuối để tự đồng bộ trạng thái **Đã nấu** sang Lịch nấu ăn.
5. **Giỏ đi chợ & Đi chợ hộ Siêu Thị Việt + GHN (1–2 phút):**
   Vào tab **Giỏ** → tích đã mua → mở **Đi chợ hộ (Siêu Thị Việt + GHN)** → xem tự động ghép sản phẩm, chọn Tỉnh/Quận/Phường tính phí ship GHN tự động, đặt đơn và theo dõi timeline + hóa đơn.
6. **Sở thích cá nhân, Mâm cơm & Thực đơn tuần (1–2 phút):**
   Mở **Sở thích cá nhân** (đặt mục tiêu/dị ứng) → vào tab **Mâm cơm** kéo Calo tạo mâm cơm → mở **Lịch nấu ăn** xem **Gợi ý phù hợp**, **Cố vấn cân bằng dinh dưỡng**, đẩy nguyên liệu đi chợ và đặt giờ nhắc nhở.
7. **Yêu thích, Đóng góp công thức, Thành tựu & Nâng cấp Premium (1 phút):**
   Xem **Thành tựu** & **Trang bị** danh hiệu, gửi thử công thức ở tab **Công thức**, mở nút vương miện **Nâng cấp Premium** xem luồng tạo VietQR SePay.
8. **Chuyển sang tài khoản Admin (1–2 phút):**
   Xem **Tổng quan**, duyệt/từ chối bài đóng góp ở **Công thức**, quản lý **Nguyên liệu**, xem **Giám sát bảo mật hệ thống / Mở khóa user** ở **Người dùng** và đối soát **Giao dịch**.

---

## 3. Chi Tiết 19 Chức Năng Theo Phân Hệ (A → F)

### PHÂN HỆ A: XÁC THỰC & BẢO MẬT TÀI KHOẢN

#### 1. Đăng ký, Đăng nhập (Email / Google) & Quên mật khẩu
- **Vị trí trên App:** Nút **Đăng nhập** / **Đăng ký** ở góc phải Header.
- **Thao tác thực tế:**
  - **Đăng ký:** Nhập Họ tên, Email, Mật khẩu (bắt buộc đạt đủ 6 điều kiện mạnh: ≥ 8 ký tự, chữ hoa, chữ thường, chữ số, ký tự đặc biệt, ≥ 4 ký tự khác nhau).
  - **Đăng nhập:** Nhập Email/Mật khẩu (có checkbox **Ghi nhớ**) hoặc bấm **Tiếp tục với Google**.
  - **Quên mật khẩu:** Bấm **Quên mật khẩu?** → nhập Email nhận OTP 6 số (hiệu lực 5 phút) → nhập OTP và mật khẩu mới.
- **Luồng xử lý:**
  - App gửi yêu cầu tới `/api/auth/*` kèm 3 header định danh thiết bị (`x-device-id`, `x-device-name`, `x-private-ip`).
  - Sai mật khẩu từ **lần thứ 5** sẽ cảnh báo số lần còn lại; sai **10 lần liên tiếp** tự khóa tài khoản (`BLOCKED`) và thu hồi toàn bộ phiên.
  - Nếu user bật 2FA → yêu cầu nhập mã 6 số (Google Authenticator TOTP hoặc OTP Email) qua `/api/auth/verify-login-otp`.
  - Nếu có thiết bị khác vừa online trong 15 phút → kích hoạt luồng **Duyệt thiết bị mới**.
  - Khi cấp token thành công: lưu `refresh_token` (`30d`), ký `accessToken` (`15m`, chứa `sid`), chạy `detectLoginAnomaly()` cảnh báo nếu thiết bị/IP lạ, và ghi `login_history`.
  - Đặt lại mật khẩu qua Quên mật khẩu sẽ tự động thu hồi toàn bộ `refresh_token` cũ.
- **File gốc:** `mobile-app/src/screens/LoginScreen.js`, `mobile-app/src/screens/RegisterScreen.js`, `mobile-app/src/services/authApi.js`, `mobile-app/src/services/client.js`, `backend-api/src/controllers/authController.js`, `backend-api/src/middlewares/auth.js`, `backend-api/src/services/securityService.js`.

#### 2. Quản lý Phiên đăng nhập & Thu hồi thiết bị
- **Vị trí trên App:** **Avatar (góc phải trên) → Bảo mật & Mật khẩu → Thiết bị đăng nhập**.
- **Thao tác thực tế:**
  - Xem các thiết bị đang hoạt động (thiết bị hiện tại có nhãn **Máy này**, hiển thị tên máy, IP LAN, thời gian đăng nhập).
  - Bấm **Đăng xuất** ở một thiết bị khác hoặc bấm **Đăng xuất máy khác** để thu hồi hàng loạt.
- **Luồng xử lý:** Modal tự làm mới mỗi **4 giây** qua `GET /api/auth/sessions`. Thu hồi qua `DELETE /api/auth/sessions/:tokenId` hoặc `POST /api/auth/sessions/revoke-others`. Thiết bị bị thu hồi sẽ bị chặn ngay ở middleware (`401 SESSION_REVOKED`) và tự đăng xuất về màn hình chính. *(Chi tiết xem Mục 4)*.
- **File gốc:** `mobile-app/src/components/AccountSecurityModal.js`, `backend-api/src/controllers/authController.js`, `backend-api/src/middlewares/auth.js`.

#### 3. Duyệt Thiết bị đăng nhập mới (Device-to-Device Approval)
- **Vị trí trên App:** Tự động bật trên **Máy mới (`LoginScreen`)** và **Máy đang đăng nhập (`App.js` + `DeviceApprovalModal`)**.
- **Thao tác thực tế:** Khi đăng nhập trên Máy B trong lúc Máy A đang hoạt động (trong vòng 15 phút gần nhất), Máy B hiện màn hình chờ đếm ngược 3 phút; Máy A hiện popup **Phê duyệt đăng nhập mới** với thông tin thiết bị, IP, phương thức và 2 nút **Từ chối** / **Cho phép**.
- **Luồng xử lý:** Máy mới poll `/status` mỗi **2,5 giây**; Máy cũ poll `/pending` mỗi **4 giây** (đồng thời gia hạn `last_seen_at`). Khi Máy cũ bấm **Cho phép**, Backend lưu `approved_by_token_id` và ở lần poll tiếp theo Máy mới nhận `accessToken` + `refreshToken` để vào app. *(Chi tiết xem Mục 4.3)*.
- **File gốc:** `mobile-app/App.js`, `mobile-app/src/components/DeviceApprovalModal.js`, `mobile-app/src/screens/LoginScreen.js`, `backend-api/src/controllers/authController.js`.

#### 4. Bảo mật nâng cao (2FA Google Authenticator, Đổi mật khẩu OTP, Cảnh báo, Rate Limit & Ban)
- **Vị trí trên App:** **Avatar → Bảo mật & Mật khẩu**.
- **Thao tác thực tế:**
  - Bật/tắt **Xác thực 2 bước (O2Auth - Google Authenticator)**: quét mã QR hoặc copy khóa thủ công, nhập mã TOTP 6 số để xác nhận.
  - **Đổi mật khẩu:** Nhập mật khẩu hiện tại & mật khẩu mới → bấm **Lấy mã OTP** (gửi về Email) → nhập OTP 6 số và bấm **Cập nhật mật khẩu**.
  - Xem **Cảnh báo hoạt động bất thường** (cảnh báo sai mật khẩu trong 24h, nhiều thiết bị/IP, chưa bật 2FA, mật khẩu ≥ 90 ngày, log DDoS/Rate Limit).
- **Bảo vệ tầng Middleware (`rateLimiter.js`):** Giới hạn **80 req/phút** (API thường), **20 req/phút** (API xác thực) và tự ban **15 phút** theo `deviceId`/`privateIp` nếu vượt **100 req/phút**. *(Chi tiết xem Mục 4.4)*.
- **File gốc:** `mobile-app/src/components/AccountSecurityModal.js`, `backend-api/src/middlewares/rateLimiter.js`, `backend-api/src/services/securityService.js`.

---

### PHÂN HỆ B: KHÁM PHÁ & GỢI Ý MÓN ĂN (CORE AI)

#### 5. Trang chủ, Tìm kiếm & Quét ảnh món ăn (AI Dish Detect)
- **Vị trí trên App:** Tab **Trang chủ**.
- **Thao tác thực tế:**
  - Xem badge lượt AI góc trên (`X/3 lượt AI` hoặc `Chef VIP`).
  - Lướt carousel **Nổi bật tuần này**, lọc chip (`Tất cả`, `Nấu nhanh ≤20p`, `Món chính`, `Món phụ`, `Tráng miệng`), tìm kiếm theo tên món/đầu bếp (có dấu hoặc không dấu), bấm **Xem thêm** (10 món/trang).
  - Bấm icon **Camera** trong thanh tìm kiếm → chụp hoặc chọn ảnh món đã nấu → xem banner kết quả (**Tên món + % độ tin cậy + nút Xem món + gợi ý phụ**).
  - Bấm 4 lối tắt nhanh: **Gợi ý từ tủ lạnh**, **Mâm cơm**, **Đi chợ**, **Lịch nấu**.
- **Luồng xử lý:** Danh sách món gọi `GET /api/recipes/trending` (ưu tiên món mới trong 48h, rating cao, nhiều lượt thích). Quét ảnh gọi `POST /api/ai/detect-dish` (App fallback sang hosted AI nếu Backend trả 404).
- **File gốc:** `mobile-app/src/screens/HomeScreen.js`, `backend-api/src/controllers/recipeController.js`, `backend-api/src/controllers/ingredientController.js`.

#### 6. Gợi ý món ăn từ nguyên liệu (4 cách nhập + Recommendation Engine)
- **Vị trí trên App:** Tab **Gợi ý** (thanh điều hướng dưới).
- **Luồng 3 bước trên App:**
  - **Bước 1 — Chọn cách nhập nguyên liệu:**
    1. *Chọn từ danh sách:* Chọn tag nguyên liệu từ `GET /api/ingredients`.
    2. *Nhập text:* Gõ tên cách nhau bởi dấu phẩy, chấm phẩy hoặc xuống dòng.
    3. *Giọng nói:* Bấm **Bắt đầu ghi âm** → đọc tên nguyên liệu → bấm **Dừng và gửi** (`POST /api/ai/detect-ingredients?type=voice`).
    4. *Chụp ảnh:* Chọn **Chụp ảnh** hoặc **Thư viện** (`POST /api/ai/detect-ingredients?type=image`, YOLOv8n).
  - **Bước 2 — Kiểm tra và chỉnh sửa nguyên liệu:** Thêm/sửa/xóa tên nguyên liệu → bấm **Tìm món ăn**.
  - **Bước 3 — Xem kết quả gợi ý:** Hiển thị món có điểm cao nhất kèm badge **`Đủ nguyên liệu`** / **`Khớp X%`** và **`Riêng cho bạn`**; bấm **Gợi ý khác** để xem các món tiếp theo trong Top 20, bấm **Làm lại** để quay lại Bước 1, hoặc mở checklist nguyên liệu / chi tiết món.
- **Luồng Recommendation Engine:** Map tên → `ingredient_ids` → gọi `POST /api/recipes/recommend` → lọc dị ứng/ăn chay, tránh lặp 5 lần gần nhất, chấm điểm `60% match_ratio + 30% match_count + 10% rating + thưởng cá nhân hóa` → ghi `recommendation_log` và trừ 1 lượt dùng nếu là Guest/Free User. *(Chi tiết xem Mục 5.1)*.
- **File gốc:** `mobile-app/src/screens/IngredientSuggestionScreen.js`, `backend-api/src/controllers/ingredientController.js`, `backend-api/src/controllers/recipeRecommendController.js`, `backend-api/src/services/recipeRecommendService.js`, `ai-service/ai_services.py`.

---

### PHÂN HỆ C: CHI TIẾT CÔNG THỨC, NẤU ĂN & ĐÁNH GIÁ

#### 7. Chi tiết công thức, Chuẩn bị nguyên liệu & Chế độ nấu từng bước
- **Vị trí trên App:** Chạm vào bất kỳ thẻ món ăn nào.
- **Thao tác & Luồng xử lý:**
  - **Tổng quan & Neo nhanh:** 4 tab cuộn nhanh (`Tổng quan`, `Nguyên liệu`, `Cách làm`, `Đánh giá`); xem dinh dưỡng, bấm **Tim** (`FAVORITE_COUNT`), **Thêm vào lịch hôm nay**, **Chia sẻ**.
  - **Nguyên liệu:** Chạm từng món để tích "Đã có" hoặc bấm **Tích đã có hết nguyên liệu**. Bấm **+** hoặc **Thêm món thiếu vào giỏ** → **Mở giỏ đi chợ**. Dữ liệu đồng bộ 2 chiều với Giỏ đi chợ (`shoppingListStorage`).
  - **Cách làm & Chế độ nấu từng bước (Cooking Mode):**
    - Xem hướng dẫn từng bước và **Video hướng dẫn bước (YouTube)** nhúng qua `YouTubeStepPlayer` (`/api/recipes/video-embed/:videoId`).
    - Khi tích đủ 100% nguyên liệu, bấm **Bắt đầu chế độ nấu từng bước** / **Nấu rảnh tay**: có đồng hồ đếm ngược (tạm dừng, `+1 phút`, bỏ qua), **Nhạc nấu ăn thư giãn**, âm thanh chuyển bước, vuốt ngang đổi bước.
    - Bấm **Hoàn thành** ở bước cuối: phát âm thanh chúc mừng và tự gọi `POST /api/meal-plans/recipes/:recipeId/cooked` (hoặc `PATCH /api/meal-plans/items/:itemId/cooked`) để **tự đánh dấu "Đã nấu"** trong Lịch nấu ăn (hoặc cho phép thêm nhanh vào bữa hôm nay).
  - **Đánh giá:** Chấm 1–5 sao + viết bình luận → bấm **Gửi đánh giá** (`POST /api/recipes/:id/ratings`, tự cập nhật thành tựu `REVIEW_COUNT`).
- **File gốc:** `mobile-app/src/screens/RecipeDetailScreen.js`, `mobile-app/src/components/YouTubeStepPlayer.js`, `backend-api/src/controllers/recipeController.js`, `backend-api/src/controllers/mealPlanController.js`.

---

### PHÂN HỆ D: GIỎ ĐI CHỢ & ĐẶT ĐI CHỢ HỘ (SIÊU THỊ VIỆT + GHN)

#### 8. Giỏ đi chợ cá nhân (Shopping List)
- **Vị trí trên App:** Tab **Giỏ**.
- **Thao tác & Luồng xử lý:**
  - Thanh lịch tuần/tháng (vuốt trái/phải đổi tuần/tháng) để lọc theo ngày mua hoặc chọn **Tất cả**.
  - Bấm **+** để tự thêm nguyên liệu thủ công (tên, số lượng, đơn vị, ngày mua).
  - Chạm để tích **Đã mua** (đồng bộ ngược về màn Chi tiết công thức; khi đủ hết nguyên liệu của một món sẽ hiện thông báo **"Mọi nguyên liệu đã sẵn sàng. Vào bếp ngay nhé!"**).
  - Bấm **Xóa đã chọn** để dọn các món đã mua.
- **File gốc:** `mobile-app/src/screens/ShoppingListScreen.js`, `mobile-app/src/utils/shoppingListStorage.js`.

#### 9. Đặt đi chợ hộ (Siêu Thị Việt + Giao Hàng Nhanh GHN)
- **Vị trí trên App:** Banner **Đi chợ hộ (Siêu Thị Việt + GHN)** ở đầu tab **Giỏ** (`GroceryOrderModal`).
- **Luồng 2 Tab & 3 Bước:**
  1. **Tab Đặt hàng — Bước 1 (Chọn hàng):** Tự đối chiếu các món chưa mua trong Giỏ đi chợ với sản phẩm từ **Siêu Thị Việt** (`GET /api/grocery/products`); hỗ trợ tìm kiếm, lọc nhóm (`Thịt & Cá`, `Rau củ`, `Trái cây`, `Gia vị`, `Tinh bột`, `Khác`), tăng/giảm số lượng, tự lưu giỏ nháp.
  2. **Tab Đặt hàng — Bước 2 (Địa chỉ & Báo giá):** Nhập thông tin nhận hàng, chọn **Tỉnh/Thành → Quận/Huyện → Phường/Xã** từ **GHN** (`/api/grocery/locations/*`), nhập mã giảm giá → hệ thống tự gọi `POST /api/grocery/quote` tính **Tiền hàng (Siêu Thị Việt) + Phí ship (GHN Staging)** → bấm **Xác nhận đặt đơn** (`POST /api/grocery/orders`).
  3. **Tab Đơn hàng (Theo dõi & Hóa đơn):** Tự poll mỗi **5 giây** (kết hợp `POST /api/webhooks/ghn`). Khi siêu thị chốt hàng (`STORE_CONFIRMED`), Backend tự tạo vận đơn GHN (`DISPATCHED_TO_CARRIER`) và cập nhật timeline 9 trạng thái tới khi `Giao thành công`; hỗ trợ **Xem hóa đơn** (`GET /api/grocery/orders/:id/invoice`).
- **File gốc:** `mobile-app/src/components/GroceryOrderModal.js`, `mobile-app/src/services/groceryApi.js`, `backend-api/src/controllers/groceryController.js`, `backend-api/src/services/supermarketService.js`, `backend-api/src/services/ghnService.js`, `backend-api/src/controllers/webhookController.js`.

---

### PHÂN HỆ E: MÂM CƠM, LỊCH NẤU ĂN & CÁ NHÂN HÓA

#### 10. Sở thích cá nhân (Khẩu vị, Mục tiêu & Dị ứng)
- **Vị trí trên App:** **Avatar → Sở thích cá nhân** (hoặc mở từ màn hình Lịch nấu ăn).
- **Thao tác & Luồng:** Chọn Mục tiêu (`Giảm cân`, `Bình thường`, `Tăng cân`), Chế độ ăn (`Bình thường`, `Eat Clean`, `Ăn chay`, `Ít tinh bột`, `Giàu đạm`), Calo mục tiêu/ngày, Nguyên liệu dị ứng & Không thích → bấm **Lưu** (`PUT /api/user-preferences`). Làm đầu vào trực tiếp cho **Gợi ý món** và **Lịch nấu ăn**.
- **File gốc:** `mobile-app/src/components/UserPreferenceModal.js`, `backend-api/src/controllers/mealPlanController.js`.

#### 11. Gợi ý Mâm cơm cân đối *(Premium — Tổ hợp Calo trên Client)*
- **Vị trí trên App:** Tab **Mâm cơm** (hoặc lối tắt trên Trang chủ).
- **Thao tác & Luồng:**
  - Chọn bữa (**Sáng** 2 món / **Trưa** 4 món / **Tối** 5 món), chọn mục tiêu (`Giảm cân` 400–600 / `Duy trì` 600–800 / `Tăng cân` 800–1200 kcal) và thanh trượt **Tổng Calo** (400–1200 kcal, bước 50) → bấm **Tạo mâm cơm**.
  - App chạy thuật toán quay lui `findBestCombo` trên Client (pool `GET /api/recipes/trending?limit=100`) để chọn đủ số món có tổng Calo sát mục tiêu nhất *(chi tiết xem Mục 5.2)*.
  - Cho phép **Đổi món này**, **Tạo lại**, mở checklist nguyên liệu, hoặc bấm **Lưu** (`POST /api/meal-sets/favorite`, cập nhật thành tựu `MEAL_SET_COUNT`).
- **File gốc:** `mobile-app/src/screens/UserMealSetScreen.js`, `backend-api/src/controllers/mealSetController.js`.

#### 12. Thực đơn / Lịch nấu ăn theo tuần & Nhắc nhở *(Hybrid Recommendation)*
- **Vị trí trên App:** **Avatar → Lịch nấu ăn** (hoặc lối tắt **Lịch nấu** trên Trang chủ).
- **Thao tác & Luồng:**
  - Chuyển đổi Lịch tuần / Lịch tháng, quản lý 3 bữa **Sáng / Trưa / Tối** từng ngày (`GET /api/meal-plans/week`).
  - Thêm món vào bữa từ: **Gợi ý phù hợp** (`GET /api/meal-plans/suggestions`, tính Calo còn lại trong ngày + gu cá nhân + xu hướng cộng đồng — *chi tiết xem Mục 5.3*), **Món yêu thích** hoặc **Mâm cơm đã lưu**.
  - Xem thẻ **Cố vấn cân bằng dinh dưỡng** (`GET /api/meal-plans/balance-advice`): tự phát hiện ngày ăn vượt/thiếu Calo và gợi ý **Thay thế** (`PATCH /api/meal-plans/items/:itemId/replace`) hoặc **Thêm món** ngay trong 1 chạm.
  - Đẩy nguyên liệu các món chưa nấu sang Giỏ đi chợ; bấm xác nhận **Đã nấu** (`PATCH /api/meal-plans/items/:itemId/cooked`).
  - Đặt giờ nhắc nhở (preset `07:00`, `11:30`, `18:00` hoặc nhập `HH:MM`) qua `PUT /api/meal-plans/reminder` + Local Notification (có nút **Kiểm tra chuông & thông báo**).
- **File gốc:** `mobile-app/src/screens/MealPlanScreen.js`, `mobile-app/src/utils/mealReminderNotifications.js`, `backend-api/src/controllers/mealPlanController.js`.

#### 13. Yêu thích, Đóng góp công thức & Thành tựu
- **Yêu thích (Tab `Yêu thích`):** Chuyển đổi giữa **Công thức** và **Mâm cơm** đã lưu; mở rộng xem nguyên liệu đẩy sang giỏ đi chợ hoặc bỏ yêu thích. (`mobile-app/src/screens/UserFavoritesScreen.js`)
- **Đóng góp công thức (Tab `Công thức`, *Premium*):** Nhập thông tin món, ảnh (upload **Cloudinary**), nguyên liệu (`Tên (số lượng đơn vị)`), các bước (`Nội dung | link YouTube`) → gửi qua `POST /api/recipes/submissions` và theo dõi trạng thái duyệt (`PENDING` / `APPROVED` / `REJECTED`). (`mobile-app/src/screens/RecipeSubmissionScreen.js`, `backend-api/src/controllers/recipeController.js`)
- **Thành tựu & Danh hiệu (`Avatar → Thành tựu`):** Theo dõi tiến độ qua 4 tiêu chí (`RECIPE_COUNT`, `REVIEW_COUNT`, `FAVORITE_COUNT`, `MEAL_SET_COUNT`) và bấm **Trang bị** (`POST /api/achievements/equip-title`) để gắn danh hiệu lên hồ sơ. (`mobile-app/src/screens/AchievementScreen.js`, `backend-api/src/services/achievementService.js`)

#### 14. Nâng cấp Premium (VietQR & Webhook SePay)
- **Vị trí trên App:** Nút **Nâng cấp Premium** (biểu tượng vương miện trên Header).
- **Luồng xử lý:** Chọn gói (`GET /api/premium-plans`) → tạo đơn `POST /api/payments` (sinh mã tham chiếu `PAY<userId>T<timestamp>`) → hiện **VietQR SePay** + đếm ngược **10 phút (600 giây)** và poll `GET /api/payments/:id/status` mỗi **3 giây** → khi chuyển khoản, **SePay** gọi `POST /api/webhooks/sepay` khớp nội dung & số tiền (sai số ≤ 100đ) để kích hoạt `user_premium_history` và gán role `PREMIUM_USER`.
- **File gốc:** `mobile-app/src/screens/UserUpgradeScreen.js`, `backend-api/src/controllers/paymentController.js`, `backend-api/src/controllers/webhookController.js`.

---

### PHÂN HỆ F: QUẢN TRỊ VIÊN (ADMIN)

*Đăng nhập tài khoản role `ADMIN` để mở 5 tab quản trị (mọi API được bảo vệ bởi `ensureAdminRole()`):*

#### 15. Tổng quan (`AdminDashboardScreen`)
- Hiển thị 4 thẻ thống kê (`GET /api/admin/stats`: Người dùng, Công thức, Chờ duyệt, Nguyên liệu), danh sách công thức mới nhất và 4 nút lối tắt quản lý.

#### 16. Quản lý Người dùng & Giám sát Bảo mật (`AdminUsersScreen`)
- Tìm kiếm, lọc (`Tất cả`, `Quản trị`, `Thành viên`, `Bị khóa`), Thêm / Sửa / Xóa mềm user, xem công thức của user.
- **Bảo mật từng user (`/api/admin/users/:id/security` & `lock-status`):** Xem `login_history`, số lần sai mật khẩu, cảnh báo bất thường, trạng thái 2FA; bấm **Khóa** (thu hồi toàn bộ phiên) hoặc **Mở khóa** (reset số lần sai về 0).
- **Giám sát bảo mật hệ thống (`/api/admin/users/security/system-logs` & `unban`):** Xem danh sách IP/thiết bị đang bị DDoS ban tạm thời kèm nút **Gỡ chặn** và nhật ký log bất thường hệ thống.

#### 17. Quản lý Công thức & Duyệt bài đóng góp (`AdminRecipeReviewScreen`)
- Quản lý công thức chính thức (CRUD + upload ảnh Cloudinary qua `/api/admin/upload/recipe-image`).
- Duyệt bài đóng góp (`/api/admin/recipe-submissions/*`): lọc `Chờ duyệt` / `Đã duyệt` / `Từ chối`; bấm **Duyệt** (tạo công thức `APPROVED` chính thức và cộng thành tựu `RECIPE_COUNT` cho tác giả) hoặc **Từ chối** kèm lý do.

#### 18. Quản lý Kho Nguyên liệu (`AdminIngredientsScreen`)
- Tìm kiếm, lọc nhóm (`Thịt & Cá`, `Rau củ`, `Gia vị`, `Trái cây`, `Tinh bột`, `Khác`), Thêm / Sửa / Xóa mềm (`HIDDEN`), upload ảnh (`/api/admin/upload/ingredient-image`), gắn `is_common` và từ khóa `keywords` hỗ trợ AI.

#### 19. Quản lý Giao dịch (`AdminTransactionsScreen`)
- Gọi `GET /api/admin/payments`, tìm kiếm theo email/tên/mã giao dịch và lọc trạng thái (`Thành công`, `Chờ`, `Thất bại`).

---

## 4. Chuyên Sâu: Bảo Mật, Định Danh Thiết Bị & Quản Lý Phiên

### 4.1. Luồng JWT, Access Token & Refresh Token Rotation
**File chính:** `backend-api/src/middlewares/auth.js`, `backend-api/src/controllers/authController.js`, `mobile-app/src/services/client.js`.

```text
[App] Đăng nhập thành công
  │
  ▼
[Backend] Tạo dòng refresh_token (30d) → thu hồi phiên cũ trùng device_id
          Ký Access Token (15m) chứa sid: token_id
  │
  ├──▶ Gọi API (gửi Access Token):
  │      authenticateAccessToken verify JWT & check sid trong refresh_token
  │      → Yêu cầu is_revoked = false và expired_at > NOW()
  │      → Nếu đã bị thu hồi: trả ngay 401 SESSION_REVOKED (chặn tức thời)
  │
  └──▶ Khi Access Token sắp hết hạn (≤ 10s) hoặc gặp 401 (trừ FormData):
         App gọi POST /api/auth/refresh (chống gọi trùng qua refreshInFlight)
         → Backend thu hồi token cũ (is_revoked = true) & cấp cặp token mới
         → Nếu refresh token hết hạn/thu hồi: clearAuthTokens() + thoát phiên
```

### 4.2. Định danh thiết bị & Quản lý phiên đang hoạt động
- **Header định danh từ App (`client.js`):** Mọi lời gọi qua `request()`, `authRequest()`, `doRefreshToken()`, `uploadFormData()` đều tự gắn:
  - `x-device-id`: Sinh ngẫu nhiên 1 lần, lưu ở `AsyncStorage` (`auth.deviceId`).
  - `x-device-name`: Chuỗi `${Platform.OS.toUpperCase()} (${Constants.deviceName || 'Mobile App'})`.
  - `x-private-ip`: IP LAN nội bộ lấy từ `expo-network` (chỉ gửi nếu là dải IP private).
- **Xem danh sách phiên (`GET /api/auth/sessions`):**
  - Xác định phiên hiện tại (`isCurrent`, nhãn **Máy này**) qua `req.authSessionId` (từ `sid`) hoặc header `x-refresh-token`.
  - Tự đồng bộ lại IP private và tên thiết bị thật cho các bản ghi cũ; tự gộp trùng theo `device_id` và ẩn các dòng HTTP client mồ côi (`okhttp/`, `CFNetwork/`, `Expo/`).
  - UI `AccountSecurityModal` poll danh sách phiên và cảnh báo bảo mật mỗi **4 giây** khi app đang mở.
- **Thu hồi phiên:**
  - Thu hồi 1 thiết bị: `DELETE /api/auth/sessions/:tokenId` (`is_revoked = true`).
  - Thu hồi toàn bộ máy khác: `POST /api/auth/sessions/revoke-others` (giữ lại `req.authSessionId` hoặc `currentRefreshToken`).

### 4.3. Luồng Duyệt Thiết Bị Đăng Nhập Mới
**Điều kiện kích hoạt:** Thiết bị mới có `x-device-id`, chưa có phiên active nào, VÀ tài khoản đang có thiết bị khác có `last_seen_at` trong vòng **15 phút** gần nhất (để tránh tự khóa tài khoản nếu máy cũ đã mất/gỡ app).

```text
[Máy B (Mới)]               [Backend]                      [Máy A (Đang login)]
Login ────────────────────▶ Có Máy A online ≤ 15p?
                            ├─ Có → Tạo request (180s)
Mở modal chờ 180s ◀─────────┴─ Trả requiresDeviceApproval
                                                           Poll /pending (4s)
Poll /status (2,5s) ──────▶ Cập nhật last_seen_at ◀─────── (Giữ online 15p)
                                                           Hiện modal Duyệt
                            Lưu APPROVED +                 Bấm CHO PHÉP / TỪ CHỐI
                            approved_by_token_id ◀──────── POST /respond
Poll lần kế tiếp ─────────▶ Đổi APPROVED → CONSUMED
Nhận Token & vào App ◀───── Ghi log + issueTokenPair()
```

### 4.4. Chống Brute-Force, Rate Limit & DDoS Ban
- **File chính:** `backend-api/src/middlewares/rateLimiter.js`, `backend-api/src/routes/auth.routes.js`, `backend-api/src/controllers/authController.js`.
- **Ban DDoS 15 phút (`ddosProtection`, gắn toàn cục cho `/api` tại `server.js`):**
  - Nếu gửi **≥ 100 request trong 1 phút** (`DDOS_WINDOW_MS = 60s`, `DDOS_MAX_REQUESTS = 100`) → tự động tạm chặn **15 phút** (`429 DDOS_TEMP_BANNED`).
  - Ưu tiên khóa theo `dev:<deviceId>` và `pip:<privateIp>` để **không ban nhầm nhiều người dùng chung Wi-Fi công cộng**.
  - Lưu vào bảng `security_ban` (tự nạp lại khi khởi động server qua `hydrateBansFromDb()`) và ghi nhật ký vào `system_security_log`.
- **Rate Limit:**
  - API thường (`/api`): **80 req/phút** (`apiRateLimiter`).
  - API xác thực (`authRateLimiter` tại `auth.routes.js` cho login, register, verify-login-otp, request-otp, verify-current-password, forgot-password, social/google): **20 req/phút**.
- **Khóa tài khoản do đoán mật khẩu:**
  - Sai mật khẩu lần **5–9**: Trả cảnh báo số lần thử còn lại (`WARNING_THRESHOLD = 5`).
  - Sai **10 lần liên tiếp**: Khóa tài khoản (`status = 'BLOCKED'`), thu hồi hết `refresh_token`, chỉ Admin mới mở khóa được tại tab Quản lý người dùng.

---

## 5. Chuyên Sâu: Hệ Thống Gợi Ý (Recommendation System)

Hiện tại dự án triển khai **3 cơ chế gợi ý / tổ hợp món ăn riêng biệt**, phục vụ đúng ngữ cảnh của từng màn hình:

### Bảng so sánh tổng quan 3 cơ chế
| Tiêu chí | 1. Tab **Gợi ý** *(Từ nguyên liệu)* | 2. Tab **Mâm cơm** *(Tổ hợp bữa ăn)* | 3. **Thực đơn / Lịch nấu ăn** *(Theo bữa & ngày)* |
| :--- | :--- | :--- | :--- |
| **Vị trí xử lý** | Backend: `POST /api/recipes/recommend`<br>(`recipeRecommendService.js`) | Client: `UserMealSetScreen.js`<br>(pool từ `GET /api/recipes/trending?limit=100`) | Backend: `GET /api/meal-plans/suggestions` & `balance-advice`<br>(`mealPlanController.js`) |
| **Bài toán chính** | Tìm món nấu được từ **nguyên liệu đang có** | Chọn đủ **2 / 4 / 5 món** sao cho tổng Calo sát mục tiêu | Đề xuất món phù hợp cho **Sáng / Trưa / Tối** của 1 ngày |
| **Thuật toán** | **Content-based + Personalization Scoring** | **Backtracking Combination Optimization** (`findBestCombo`) | **Context-aware Hybrid Recommendation** (Nội dung + Hành vi cá nhân + Cộng đồng + Calo động) |
| **Lọc dị ứng / Ăn chay** | **Có** (lọc cứng từ `user_preference`) | **Chưa áp dụng** (lấy từ trending pool) | **Có** (lọc cứng từ `user_preference`) |
| **Học hành vi lịch sử** | Món đã thích, `dish_type` từng thích/đã nấu | Không | Món đã nấu 30 ngày, nguyên liệu & `dish_type` quen thuộc, đánh giá ≥ 4★, xu hướng cộng đồng |
| **Cơ chế chống lặp** | Loại món xuất hiện trong **5 lần gợi ý gần nhất** (`recommendation_log`) | Không chọn trùng món trong cùng 1 mâm | Phạt điểm nếu trùng **cùng ngày** (`-0.45`) hoặc trùng **7 ngày gần đây** ở cùng bữa (`-0.22`) |

---

### 5.1. Recommendation ở Tab Gợi ý (`recipeRecommendService.js`)
1. **Chuẩn hóa đầu vào (App → Backend):**
   - App nhận danh sách tên nguyên liệu (từ Chọn tag / Nhập text / AI Voice / AI Image) rồi map sang `ingredient_ids` theo `GET /api/ingredients` (khớp trực tiếp, bỏ tiền tố phân loại *quả/con/trái/củ...*, khớp theo token & `keywords`).
2. **Truy vấn ứng viên SQL (tối đa 60 món `APPROVED`):**
   - Chỉ lấy các công thức chứa ít nhất 1 `ingredient_id` đầu vào; SQL tính sẵn `match_count`, `match_ratio = match_count / total_ingredients` và `avg_rating`.
3. **Lọc cứng & Chống lặp:**
   - Nếu user đã đăng nhập và có `user_preference`: loại mọi món chứa nguyên liệu nằm trong `allergy`, `dislike_ingredient`, hoặc 15 từ khóa thịt/cá/hải sản (`VEGETARIAN_EXCLUDES`) nếu ăn chay.
   - Đọc 5 bản ghi mới nhất trong `recommendation_log` để loại món đã thấy gần đây (nếu sau lọc còn `< 3` món thì giữ lại pool ban đầu để không bị rỗng).
4. **Công thức chấm điểm (`computeScore`):**
   ```text
   Score = 0.60 * match_ratio
         + 0.30 * min(match_count / 10, 1)
         + 0.10 * (avg_rating / 5)
         + Personalization Bonus
   ```
   - **Thưởng cá nhân hóa:** Món đã yêu thích (`+0.06`), `dish_type` trùng gu hay yêu thích/đã nấu (`+0.05`), Calo hợp mục tiêu (Giảm cân `< 450 kcal`: `+0.05`, Tăng cân `> 600 kcal`: `+0.05`, Duy trì `400–700 kcal`: `+0.03`).
5. **Xuất kết quả:** Sắp xếp giảm dần, lấy **Top 20** (kèm `match_percent`, `is_perfect_match`, `is_personalized`) và ghi log bất đồng bộ vào `recommendation_log`.

---

### 5.2. Tổ hợp Calo ở Tab Mâm cơm (`UserMealSetScreen.js`)
1. App tải sẵn tối đa **100 món** từ `GET /api/recipes/trending?limit=100` (không truyền dữ liệu cá nhân hóa).
2. Xác định số lượng món cố định theo bữa: **Bữa sáng = 2 món**, **Bữa trưa = 4 món**, **Bữa tối = 5 món**.
3. User chọn mục tiêu & kéo thanh **Tổng Calo** (`400–1200 kcal`, bước 50).
4. Thuật toán **`findBestCombo` (Quay lui / Backtracking)** duyệt các tổ hợp `pickCount` món để tìm bộ có độ lệch `|Tổng calories - targetCalories|` **nhỏ nhất** (món chưa có Calo tạm tính bằng `targetCalories / pickCount`).
5. Khi bấm **Đổi món này** (`handleSwapMealItem`): giữ nguyên các món khác trong mâm, chọn 1 món mới chưa dùng sao cho tổng Calo cả mâm sát `targetCalories` nhất.
6. Khi bấm **Lưu**: gọi `POST /api/meal-sets/favorite` để lưu mâm cơm vào DB.

---

### 5.3. Hybrid Recommendation ở Thực đơn / Lịch nấu ăn (`mealPlanController.js`)

#### A. Gợi ý món theo từng ô bữa (`GET /api/meal-plans/suggestions`)
1. **Phân bổ Calo động (Dynamic Calorie Allocation):**
   - Mục tiêu ngày (`dailyTargetCal`): lấy `user_preference.target_calories`, nếu chưa đặt sẽ dùng mức mặc định (**Giảm cân:** `1350`, **Duy trì:** `1800`, **Tăng cân:** `2400 kcal`).
   - Tỉ trọng mặc định mỗi bữa (`MEAL_CALORIE_SHARE`): **Sáng `25%`**, **Trưa `40%`**, **Tối `35%`**.
   - Nếu ngày đó đã có món ở bữa khác (`alreadyPlannedDailyCal > 0`), hệ thống tự lấy **Calo còn lại của ngày** chia lại cho bữa hiện tại và các bữa còn trống (tối thiểu `60 kcal`).
2. **Thu thập ứng viên & Lọc cứng:**
   - Gộp tối đa 100 món nằm trong biên độ `[max(40, targetCal * 0.35), max(targetCal * 1.65, targetCal + 140)]` + tối đa 40 món **xu hướng cộng đồng** (nhiều người nấu/thích 30 ngày qua).
   - Loại bỏ món vi phạm dị ứng, nguyên liệu không thích hoặc chế độ ăn chay.
3. **Chấm điểm đa thành phần (`totalScore`) & Sinh lý do:**
   - **Khớp Calo mục tiêu (`calScore`, tối đa `0.25`):** Càng gần `targetCal` điểm càng cao.
   - **Thưởng/Phạt mục tiêu (`goalScore`, `-0.10` đến `+0.12`):** Thưởng nếu đúng ngưỡng mục tiêu, phạt nhẹ nếu lệch quá xa.
   - **Khớp chế độ ăn (`dietScore`, `+0.07`):** Đối chiếu từ khóa `diet_type` trong tên/loại/mô tả món.
   - **Học gu cá nhân (`tasteScore` max `0.18` + `ingScore` max `0.14`):** Học trọng số loại món & từng nguyên liệu từ món đã nấu 30 ngày (`+3`/`+2`), món yêu thích (`+2`/`+1.5`), món đánh giá ≥ 4★ (`+1.5`), món lên lịch 7 ngày (`+0.5`).
   - **Thói quen riêng theo món (`userTrendScore`, max `0.23`):** Số lần tự nấu món đó (`+0.08`), từng nấu đúng khung bữa này (`+0.04`), đã thích (`+0.07`), chấm ≥ 4★ (`+0.04`).
   - **Xu hướng cộng đồng (`communityTrendScore`, max `~0.22`):** Lượt người khác nấu 30 ngày (`+0.11`), lượt người khác thích (`+0.05`), điểm đánh giá trung bình ≥ 4★ (`+0.06`).
   - **Chống lặp (`freshnessScore`):** Trùng món trong cùng ngày (`-0.45`), trùng cùng bữa trong 7 ngày gần nhất (`-0.22`), món mới (`+0.10`).
4. **Trả về Top 20:** Quy đổi `match_score` (10–99%) và gắn câu lý do cụ thể (`suggestion_reason` như *"Bạn hay nấu & đánh giá cao"*, *"Xu hướng cộng đồng (X lượt nấu)"*, *"Hợp gu nấu ăn của bạn"*...).

#### B. Cố vấn cân bằng dinh dưỡng ngày (`GET /api/meal-plans/balance-advice`)
- **Cân bằng (`BALANCED`):** Tổng Calo nằm trong khoảng `80% – 115%` mục tiêu ngày (hoặc lệch ≤ 80 kcal).
- **Vượt ngưỡng (`OVER`):** Tổng Calo `> 115%` mục tiêu và dư `> 80 kcal` → chọn món **chưa nấu có Calo cao nhất** trong ngày và đề xuất **3 món thay thế nhẹ hơn** (gần `curCal - diff` nhất, vẫn lọc dị ứng/ăn chay và không trùng trong ngày).
- **Thiếu năng lượng (`UNDER`):** Có ≥ 2 món nhưng tổng Calo `< 80%` mục tiêu và thiếu `> 80 kcal` → nếu còn bữa trống thì đề xuất **Thêm (`ADD`)** 3 món vào bữa trống; nếu đã kín 3 bữa thì chọn món chưa nấu ít Calo nhất để đề xuất **Thay thế (`REPLACE`)** món giàu năng lượng hơn.
