# Tài Liệu Chức Năng & Hướng Dẫn Demo App NutriChef

Tài liệu tóm tắt toàn bộ chức năng hiện có, thứ tự demo hợp lý, thao tác bấm nút, luồng hoạt động cơ bản và vị trí file logic gốc.

---

## 1. Thứ tự nên demo trước (Lộ trình chuẩn 5–10 phút)

Nên demo theo mạch từ **người dùng mới -> trải nghiệm cốt lõi (AI & Nấu ăn) -> tiện ích mở rộng -> Admin**:

1. **Khởi động & Đăng nhập / Bảo mật** (tạo ấn tượng đầu, có tài khoản để mở khóa mọi tab).
2. **Trang chủ & Quét ảnh món ăn (AI Dish Detect)** (nhanh, trực quan).
3. **Gợi ý món từ nguyên liệu (Text / Giọng nói / Ảnh AI)** *(Tính năng ăn tiền nhất của app)*.
4. **Chi tiết công thức & Chế độ nấu từng bước** (tích nguyên liệu, xem video YouTube, hoàn thành món để nhận thành tựu).
5. **Giỏ đi chợ & Đặt đi chợ hộ (Siêu Thị Việt + GHN)** (luồng thực tế từ thiếu nguyên liệu -> đặt giao hàng).
6. **Gợi ý mâm cơm & Lịch nấu ăn theo tuần** (tính calo, cân bằng dinh dưỡng, đặt nhắc nhở).
7. **Yêu thích, Đóng góp công thức & Thành tựu / Sở thích cá nhân**.
8. **Nâng cấp Premium (VietQR / SePay)**.
9. **Chuyển sang tài khoản Admin** để demo duyệt món, quản lý nguyên liệu, người dùng, bảo mật và giao dịch.

---

## 2. Chi tiết chức năng, cách bấm demo & file logic gốc

### A. Xác thực & Bảo mật tài khoản

#### 1. Đăng nhập, Đăng ký, Quên mật khẩu & Google Login
- **Thao tác demo:**
  - Ở góc phải Header, bấm **Đăng nhập** hoặc **Đăng ký**.
  - Nhập Email/Mật khẩu rồi bấm **Đăng nhập** (hoặc bấm **Đăng nhập với Google**).
  - Nếu quên mật khẩu: bấm **Quên mật khẩu** -> nhập Email nhận OTP -> nhập OTP & mật khẩu mới.
  - Có thể bấm dùng thử ở chế độ **Khách (Guest)** trên Trang chủ (giới hạn 3 lượt gợi ý miễn phí).
- **Luồng cơ bản:** App gửi thông tin tới `/api/auth/*` -> Backend kiểm tra DB (`users`), cấp Access Token + Refresh Token -> App lưu phiên đăng nhập. Nếu có 2FA hoặc thiết bị lạ sẽ yêu cầu xác thực thêm.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/LoginScreen.js`, `mobile-app/src/screens/RegisterScreen.js`, `mobile-app/src/services/authApi.js`
  - Backend: `backend-api/src/controllers/authController.js`, `backend-api/src/services/authService.js`, `backend-api/src/services/emailService.js`

#### 2. Bảo mật nâng cao (2FA, Phê duyệt thiết bị mới, Quản lý phiên, Đổi mật khẩu)
- **Thao tác demo:**
  - Bấm icon **Avatar (góc phải trên)** -> chọn **Bảo mật & Mật khẩu**.
  - Tại đây có thể: Bật/tắt **Xác thực 2 bước (2FA - Email OTP hoặc TOTP Authenticator)**, xem **Cảnh báo bảo mật**, thu hồi **Phiên đăng nhập trên thiết bị khác**, hoặc **Đổi mật khẩu**.
  - Khi đăng nhập trên máy mới, máy cũ sẽ hiện popup **Phê duyệt đăng nhập thiết bị mới** -> bấm **Chấp nhận** hoặc **Từ chối**.
- **Luồng cơ bản:** App gọi `/api/auth/security/*`, `/api/auth/sessions/*`, `/api/auth/login-approvals/*` -> Backend xác thực, tạo mã QR TOTP / gửi OTP mail, ghi log cảnh báo và cập nhật trạng thái phiên trong DB.
- **Logic gốc:**
  - Mobile: `mobile-app/src/components/AccountSecurityModal.js`, `mobile-app/src/components/DeviceApprovalModal.js`
  - Backend: `backend-api/src/services/securityService.js`, `backend-api/src/controllers/authController.js`

---

### B. Khám phá & Gợi ý món ăn (Core AI)

#### 3. Trang chủ, Tìm kiếm, Lọc danh mục & Nhận diện món ăn bằng ảnh (AI)
- **Thao tác demo:**
  - Tab **Trang chủ**: Lướt xem **Món nổi bật (Spotlight)**, bấm các **Chip danh mục / Xu hướng** để lọc món, bấm **Xem thêm** để tải tiếp danh sách.
  - Bấm vào ô **Tìm kiếm** -> gõ tên món / tên đầu bếp.
  - Bấm icon **Camera** ngay trong thanh tìm kiếm -> chọn/chụp ảnh món ăn đã nấu -> AI trả về tên món + độ tin cậy -> bấm vào kết quả để mở trang chi tiết món.
  - Bấm **4 nút truy cập nhanh** trên Trang chủ để nhảy thẳng tới: Gợi ý nguyên liệu, Mâm cơm, Giỏ đi chợ, Lịch nấu ăn.
- **Luồng cơ bản:** App gọi `GET /api/recipes/trending` lấy danh sách món. Khi quét ảnh món, App gửi ảnh lên `POST /api/ai/detect-dish` -> Backend chuyển tiếp sang AI Service nhận diện món và trả `recipe_id` khớp nhất.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/HomeScreen.js`
  - Backend: `backend-api/src/controllers/recipeController.js`, `backend-api/src/controllers/ingredientController.js` (`detectDish`)
  - AI: `ai-service/ai_services.py`

#### 4. Gợi ý món ăn từ nguyên liệu (Nhập chữ / Giọng nói / Ảnh AI)
- **Thao tác demo:**
  - Vào tab **Gợi ý** (thanh điều hướng dưới).
  - **Bước 1 (Chọn cách nhập):**
    - *Nhập tay:* Bấm chọn nhanh các tag nguyên liệu có sẵn hoặc gõ tên (vd: `trứng, hành, cà chua`).
    - *Giọng nói:* Chọn tab **Giọng nói** -> bấm giữ/chạm nút **Mic** để ghi âm nói tên nguyên liệu -> bấm dừng để AI tách từ khóa.
    - *Hình ảnh:* Chọn tab **Hình ảnh** -> bấm **Chụp ảnh** hoặc **Chọn từ thư viện** -> AI YOLOv8 nhận diện các nguyên liệu trong ảnh.
    - Bấm **Tiếp tục**.
  - **Bước 2 (Kiểm tra danh sách):** Thêm/xóa nguyên liệu vừa nhận diện -> bấm **Tìm món ăn**.
  - **Bước 3 (Xem kết quả):** Xem món phù hợp nhất (% khớp nguyên liệu), bấm **Gợi ý tiếp theo** để xem món khác, bấm **Tim** để yêu thích, hoặc bấm vào thẻ món để mở **Chi tiết công thức**. *(User thường bị giới hạn 3 lượt/ngày nếu chưa lên Premium).*
- **Luồng cơ bản:**
  - Voice/Image: App gửi file tới `/api/ai/detect-ingredients` -> Backend forward qua Python AI Service (`/detect/voice` dùng SpeechRecognition hoặc `/detect/image` dùng YOLOv8) -> trả về mảng nguyên liệu đã chuẩn hóa theo DB.
  - Gợi ý món: App gửi danh sách nguyên liệu lên `POST /api/recipes/recommend` -> Backend chấm điểm độ khớp nguyên liệu, ưu tiên theo **Sở thích cá nhân** và trừ quota nếu là Free/Guest.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/IngredientSuggestionScreen.js`
  - Backend: `backend-api/src/controllers/ingredientController.js`, `backend-api/src/controllers/recipeRecommendController.js`, `backend-api/src/services/recipeRecommendService.js`
  - AI: `ai-service/ai_services.py` (`/detect/voice`, `/detect/image`)

---

### C. Chi tiết món ăn, Nấu ăn & Đánh giá

#### 5. Chi tiết công thức, Video từng bước & Chế độ nấu ăn (Cooking Mode)
- **Thao tác demo:**
  - Bấm vào bất kỳ thẻ món ăn nào để mở **Chi tiết công thức**.
  - Xem thông tin dinh dưỡng (Calo, Protein, Carb, Fat), bấm **Tim** (Yêu thích).
  - Ở tab **Nguyên liệu**: Chạm từng nguyên liệu để tích **"Đã có"**, hoặc bấm **Tích đã có hết nguyên liệu**. Nếu thiếu món nào, bấm nút **+** bên cạnh hoặc bấm **Thêm món thiếu vào giỏ** -> bấm **Mở giỏ đi chợ**.
  - Bấm **Bắt đầu chế độ nấu từng bước** *(yêu cầu tích đủ nguyên liệu trước)*: Xem hướng dẫn từng bước + bấm mở **Video hướng dẫn bước** (YouTube Player tích hợp) -> bấm **Hoàn thành nấu ăn** ở bước cuối để ghi nhận lịch sử nấu (mở khóa thành tựu & tự đánh dấu "Đã nấu" nếu món nằm trong Lịch nấu ăn).
  - Ở tab **Đánh giá**: Chọn số sao + viết bình luận -> bấm **Gửi đánh giá**.
- **Luồng cơ bản:** App gọi `GET /api/recipes/:id`, `POST /api/recipes/:id/favorite`, `POST /api/recipes/:id/ratings`. Khi hoàn thành nấu ăn, App gọi API đánh dấu đã nấu trong lịch & kích hoạt kiểm tra thành tựu.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/RecipeDetailScreen.js`, `mobile-app/src/components/YouTubeStepPlayer.js`
  - Backend: `backend-api/src/controllers/recipeController.js`, `backend-api/src/controllers/achievementController.js`

---

### D. Đi chợ & Đặt hàng giao tận nơi

#### 6. Giỏ đi chợ cá nhân (Shopping List)
- **Thao tác demo:**
  - Vào tab **Giỏ**.
  - Lọc theo **Ngày** trên thanh lịch tuần/tháng ở trên cùng.
  - Bấm dấu **+** ở góc phải trên để **Thêm nguyên liệu thủ công** (chọn ngày, tên, số lượng, đơn vị).
  - Chạm vào từng món hoặc từng nhóm để đánh dấu **Đã mua**, bấm nút **Xóa món đã mua** để dọn giỏ.
  - Khi tất cả nguyên liệu của một món đã được tích đủ, app hiện thông báo **Sẵn sàng nấu** để mở thẳng công thức nấu.
- **Luồng cơ bản:** Dữ liệu giỏ đi chợ lưu cục bộ theo tài khoản bằng `AsyncStorage` (kết hợp đồng bộ khi thêm từ công thức hoặc lịch nấu ăn).
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/ShoppingListScreen.js`, `mobile-app/src/utils/shoppingListStorage.js`

#### 7. Đặt đi chợ hộ (Siêu Thị Việt + Giao Hàng Nhanh GHN)
- **Thao tác demo:**
  - Trong tab **Giỏ**, bấm nút **Đặt đi chợ hộ**.
  - **Bước 1 (Chọn hàng):** Xem sản phẩm khớp từ Siêu Thị Việt (có thể thêm/bớt số lượng hoặc chọn sản phẩm thay thế).
  - **Bước 2 (Địa chỉ & Báo giá):** Chọn Tỉnh/Thành, Quận/Huyện, Phường/Xã (lấy từ API GHN), nhập địa chỉ chi tiết -> hệ thống tự gọi báo giá **Tiền hàng + Phí ship GHN**.
  - **Bước 3 (Đặt đơn & Theo dõi):** Bấm **Xác nhận đặt đơn** -> chuyển sang tab **Đơn hàng** để xem trạng thái tự động cập nhật (Chờ siêu thị kiểm hàng -> Đã chốt hàng -> Tạo vận đơn GHN -> Đang giao) và bấm **Xem hóa đơn**.
- **Luồng cơ bản:** App gọi `/api/grocery/products`, `/api/grocery/locations/*`, `POST /api/grocery/quote` và `POST /api/grocery/orders`. Backend kết nối trực tiếp API **Siêu Thị Việt** (tìm hàng, chốt đơn) và **GHN** (tính phí ship, tạo vận đơn, nhận webhook/poll trạng thái).
- **Logic gốc:**
  - Mobile: `mobile-app/src/components/GroceryOrderModal.js`, `mobile-app/src/services/groceryApi.js`
  - Backend: `backend-api/src/controllers/groceryController.js`, `backend-api/src/services/supermarketService.js`, `backend-api/src/services/ghnService.js`, `backend-api/src/controllers/webhookController.js`

---

### E. Mâm cơm, Lịch nấu ăn & Cá nhân hóa

#### 8. Gợi ý mâm cơm cân đối (Sáng / Trưa / Tối)
- **Thao tác demo:**
  - Vào tab **Mâm cơm**.
  - Chọn bữa (**Bữa sáng / Bữa trưa / Bữa tối**), kéo chọn mức **Calo mục tiêu** và số món.
  - Bấm **Tạo mâm cơm** -> App hiển thị combo các món đủ dinh dưỡng (Món chính, Canh, Rau/Phụ...) kèm tổng Calo.
  - Bấm **Lưu** để lưu mâm cơm vào mục Yêu thích, hoặc bấm vào từng món để xem chi tiết.
- **Luồng cơ bản:** App lọc & tổ hợp danh sách công thức theo loại bữa và ngân sách calo; khi bấm **Lưu**, App gọi `POST /api/meal-sets/favorite` lưu tổ hợp món vào DB.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/UserMealSetScreen.js`
  - Backend: `backend-api/src/controllers/mealSetController.js`

#### 9. Lịch nấu ăn theo tuần & Nhắc nhở giờ nấu
- **Thao tác demo:**
  - Bấm **Avatar (góc phải trên)** -> **Lịch nấu ăn** (hoặc từ nút nhanh trên Trang chủ).
  - Chọn ngày trong tuần -> bấm **Thêm món** vào khung giờ (Sáng/Trưa/Tối), có thể chọn từ danh sách **Gợi ý phù hợp** hoặc bấm **Thay thế món**.
  - Xem thanh **Đánh giá cân bằng dinh dưỡng trong ngày** (Calo/Macro so với mục tiêu).
  - Bấm **Thêm nguyên liệu vào giỏ** để đẩy toàn bộ nguyên liệu các món trong ngày sang Giỏ đi chợ.
  - Bấm nút **Nhắc nhở** -> chọn giờ (HH:MM) -> bấm **Lưu** để đặt thông báo nhắc nấu ăn trên thiết bị.
  - Chạm trạng thái **Đã nấu / Chưa nấu** để theo dõi tiến độ.
- **Luồng cơ bản:** App gọi `/api/meal-plans/week`, `/api/meal-plans/suggestions`, `/api/meal-plans/balance-advice`, `POST /api/meal-plans/items`, `PUT /api/meal-plans/reminder` -> Backend lưu vào DB và Mobile đặt Local Notification theo giờ đã chọn.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/MealPlanScreen.js`, `mobile-app/src/utils/mealReminderNotifications.js`
  - Backend: `backend-api/src/controllers/mealPlanController.js`

#### 10. Sở thích cá nhân (Khẩu vị, Dị ứng, Chế độ ăn)
- **Thao tác demo:**
  - Bấm **Avatar (góc phải trên)** -> **Sở thích cá nhân**.
  - Chọn **Chế độ ăn** (Ăn chay, Eat Clean, Keto...), **Nguyên liệu dị ứng/không thích**, **Mục tiêu Calo** -> bấm **Lưu**.
- **Luồng cơ bản:** App gọi `PUT /api/user-preferences` -> Backend lưu cấu hình và dùng để lọc/ưu tiên món ở mục Gợi ý món ăn và Lịch nấu ăn.
- **Logic gốc:**
  - Mobile: `mobile-app/src/components/UserPreferenceModal.js`
  - Backend: `backend-api/src/routes/userPreference.routes.js`

#### 11. Danh sách Yêu thích (Món ăn & Mâm cơm)
- **Thao tác demo:**
  - Vào tab **Yêu thích**.
  - Chuyển qua lại 2 mục: **Món ăn yêu thích** và **Mâm cơm đã lưu**.
  - Bấm vào món/mâm để xem chi tiết hoặc bấm icon **Tim** để bỏ yêu thích.
- **Luồng cơ bản:** App gọi `GET /api/recipes/favorites` và `GET /api/meal-sets/favorites` để hiển thị danh sách đã lưu của user.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/UserFavoritesScreen.js`
  - Backend: `backend-api/src/controllers/recipeController.js`, `backend-api/src/controllers/mealSetController.js`

#### 12. Đóng góp công thức mới
- **Thao tác demo:**
  - Vào tab **Công thức**.
  - Điền tên món, mô tả, thời gian nấu, calo, chọn ảnh món, thêm danh sách nguyên liệu & các bước thực hiện -> bấm **Gửi công thức**.
  - Kéo xuống dưới để xem danh sách **Công thức đã gửi** và trạng thái (**Chờ duyệt / Đã duyệt / Từ chối**).
- **Luồng cơ bản:** App upload form + ảnh (`multipart/form-data`) lên `POST /api/recipes/submissions` -> Backend lưu ảnh lên Cloudinary, lưu bản nháp vào DB với trạng thái `pending` chờ Admin duyệt.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/RecipeSubmissionScreen.js`
  - Backend: `backend-api/src/controllers/recipeController.js` (`submitRecipe`, `getMySubmissions`), `backend-api/src/services/cloudinaryService.js`

#### 13. Thành tựu & Danh hiệu (Gamification)
- **Thao tác demo:**
  - Bấm **Avatar (góc phải trên)** -> **Thành tựu**.
  - Xem các huy hiệu đã mở khóa (dựa trên số món đã nấu, số đánh giá, số công thức đóng góp...).
  - Bấm nút **Trang bị** ở một danh hiệu đã mở khóa để gắn danh hiệu lên hồ sơ.
- **Luồng cơ bản:** App gọi `GET /api/achievements` và `POST /api/achievements/equip-title` -> Backend tính toán tiến độ từ lịch sử hoạt động của user và lưu danh hiệu đang dùng.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/AchievementScreen.js`, `mobile-app/src/services/achievementApi.js`
  - Backend: `backend-api/src/controllers/achievementController.js`, `backend-api/src/services/achievementService.js`

#### 14. Nâng cấp gói Premium (Thanh toán QR SePay)
- **Thao tác demo:**
  - Trên Header (bên trái Avatar) bấm nút **Nâng cấp Premium** (hình vương miện).
  - Chọn gói VIP (Tháng / Năm) -> bấm **NÂNG CẤP NGAY**.
  - Hệ thống hiện mã **VietQR** -> Quét chuyển khoản đúng nội dung (hoặc mô phỏng webhook SePay ở Backend) -> App tự động polling và báo **Nâng cấp thành công**, bấm **Bắt đầu trải nghiệm**.
- **Luồng cơ bản:** App gọi `POST /api/payments` tạo giao dịch pending + link VietQR, sau đó gọi định kỳ `GET /api/payments/:id/status`. Khi tiền vào, SePay gọi `POST /api/webhooks/sepay` -> Backend kích hoạt Premium cho user.
- **Logic gốc:**
  - Mobile: `mobile-app/src/screens/UserUpgradeScreen.js`
  - Backend: `backend-api/src/controllers/paymentController.js`, `backend-api/src/controllers/webhookController.js` (`sepayWebhook`)

---

### F. Phân hệ Quản trị (Admin)

*Đăng nhập bằng tài khoản có quyền `admin`, thanh điều hướng dưới sẽ tự đổi thành 5 tab quản trị:*

#### 15. Tổng quan hệ thống (Admin Dashboard)
- **Thao tác demo:** Tab **Tổng quan** -> xem 4 thẻ thống kê nhanh (Người dùng, Công thức, Chờ duyệt, Nguyên liệu) và bấm 4 nút điều hướng nhanh xuống các mục quản lý.
- **Luồng cơ bản:** App gọi `GET /api/admin/stats` lấy số liệu tổng hợp từ DB.
- **Logic gốc:** `mobile-app/src/screens/AdminDashboardScreen.js` | `backend-api/src/controllers/admin/adminStatsController.js`

#### 16. Quản lý người dùng & Giám sát bảo mật
- **Thao tác demo:**
  - Tab **Người dùng**: Tìm kiếm user, bấm **Thêm / Sửa / Xóa**, bấm **Khóa / Mở khóa** tài khoản, xem danh sách công thức của user đó.
  - Bấm mục **Giám sát bảo mật hệ thống**: Xem log truy cập bất thường, xem lịch sử bảo mật của từng user, hoặc bấm **Gỡ chặn (Unban)** IP/client bị khóa nhầm do rate-limit/DDoS.
- **Luồng cơ bản:** App gọi `/api/admin/users/*` -> Backend thao tác CRUD user, cập nhật trạng thái khóa và quản lý bảng ban/security logs.
- **Logic gốc:** `mobile-app/src/screens/AdminUsersScreen.js` | `backend-api/src/controllers/admin/adminUserController.js`, `backend-api/src/middlewares/rateLimiter.js`

#### 17. Quản lý công thức & Duyệt món người dùng gửi
- **Thao tác demo:**
  - Tab **Công thức**: Xem danh sách công thức chính thức (Thêm / Sửa / Xóa, upload ảnh món).
  - Chuyển sang bộ lọc/mục **Chờ duyệt**: Xem món do user gửi lên -> bấm **Duyệt** (công thức xuất hiện lên app) hoặc **Từ chối** (kèm lý do).
- **Luồng cơ bản:** App gọi `/api/admin/recipes/*` và `PATCH /api/admin/recipe-submissions/:id/review` -> Backend cập nhật trạng thái submission, nếu duyệt sẽ tạo bản ghi công thức chính thức.
- **Logic gốc:** `mobile-app/src/screens/AdminRecipeReviewScreen.js` | `backend-api/src/controllers/admin/adminRecipeController.js`, `backend-api/src/controllers/admin/adminUploadController.js`

#### 18. Quản lý kho nguyên liệu
- **Thao tác demo:**
  - Tab **Nguyên liệu**: Tìm kiếm nguyên liệu, bấm **Thêm nguyên liệu**, **Sửa** hoặc **Xóa (xóa mềm)** nguyên liệu kèm ảnh.
- **Luồng cơ bản:** App gọi `/api/admin/ingredients/*` -> Backend cập nhật bảng nguyên liệu (đồng thời AI Service cũng đồng bộ danh sách nguyên liệu từ `/api/internal/all-ingredients`).
- **Logic gốc:** `mobile-app/src/screens/AdminIngredientsScreen.js` | `backend-api/src/controllers/admin/adminIngredientController.js`, `backend-api/src/services/adminIngredientService.js`

#### 19. Quản lý giao dịch nâng cấp Premium
- **Thao tác demo:**
  - Tab **Giao dịch**: Tìm kiếm theo mã giao dịch/email, xem lịch sử thanh toán gói VIP và trạng thái thành công/chờ xử lý.
- **Luồng cơ bản:** App gọi `GET /api/admin/payments` trả về toàn bộ lịch sử giao dịch nâng cấp Premium.
- **Logic gốc:** `mobile-app/src/screens/AdminTransactionsScreen.js` | `backend-api/src/controllers/admin/adminPaymentController.js`
