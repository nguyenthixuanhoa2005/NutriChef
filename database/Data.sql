-- =======================================================
-- =======================================================
-- BƯỚC 1: LÀM SẠCH DỮ LIỆU SEED (GIỮ NGUYÊN CẤU TRÚC BẢNG)
-- Chạy DB.sql trước để tạo schema, sau đó chạy file này.
-- =======================================================
BEGIN;
TRUNCATE TABLE
    grocery_order_event, grocery_shipment, grocery_order,
    login_approval_request, system_security_log, security_ban,
    otp_verification, login_history,
    meal_plan_item, meal_plan, user_achievement, achievement,
    recipe_submission, user_preference, recommendation_log,
    user_premium_history, payment, refresh_token, user_role,
    favorite_meal_set, meal_set_recipe, favorite_recipe, rating,
    recipe_ingredient_map, meal_set, recipe, ingredient,
    premium_plan, role, app_user
RESTART IDENTITY CASCADE;
-- =======================================================
-- =======================================================
-- BƯỚC 2: INSERT DATA
-- =======================================================
-- (removed debug query)
--////////////////////////////
-- 4. USER 
INSERT INTO app_user (email, password_hash, full_name, status) VALUES 
('hoa@gmail.com', 'Hoa_24122005', 'Nguyễn Thị Hoa', 'ACTIVE'),
('nam@gmail.com', 'Abc@123', 'Trần Văn Nam', 'ACTIVE'),
('lan@gmail.com', 'Abc@123', 'Lê Thị Lan', 'ACTIVE'),
('hung@gmail.com', 'Abc@123', 'Phạm Văn Hùng', 'ACTIVE'),
('mai@gmail.com', 'Abc@123', 'Hoàng Thị Mai', 'ACTIVE'),
('tuan@gmail.com', 'Abc@123', 'Vũ Anh Tuấn', 'ACTIVE'),
('cuc@gmail.com', 'Abc@123', 'Ngô Thu Cúc', 'BLOCKED'),
('truc@gmail.com', 'Abc@123', 'Đinh Thanh Trúc', 'ACTIVE'),
('minh@gmail.com', 'Abc@123', 'Lý Bình Minh', 'ACTIVE'),
('hieu@gmail.com', 'Abc@123', 'Trương Trung Hiếu', 'ACTIVE'),
('thao@gmail.com', 'Abc@123', 'Bùi Phương Thảo', 'ACTIVE'),
('dat@gmail.com', 'Abc@123', 'Đỗ Thành Đạt', 'DELETED'),
('linh@gmail.com', 'Abc@123', 'Dương Thùy Linh', 'ACTIVE'),
('quan@gmail.com', 'Abc@123', 'Hà Anh Quân', 'ACTIVE'),
('nhung@gmail.com', 'Abc@123', 'Phan Tuyết Nhung', 'ACTIVE'),
('son@gmail.com', 'Abc@123', 'Cao Thái Sơn', 'ACTIVE'),
('ha@gmail.com', 'Abc@123', 'Trịnh Thu Hà', 'ACTIVE'),
('phong@gmail.com', 'Abc@123', 'Lưu Thanh Phong', 'ACTIVE'),
('yenca@gmail.com', 'Abc@123', 'Nguyễn Hải Yến', 'ACTIVE'),
('duy@gmail.com', 'Abc@123', 'Trần Khánh Duy', 'ACTIVE'),
('nga@gmail.com', 'Abc@123', 'Phạm Quỳnh Nga', 'ACTIVE'),
('khoi@gmail.com', 'Abc@123', 'Hoàng Minh Khôi', 'ACTIVE'),
('vy@gmail.com', 'Abc@123', 'Vũ Tường Vy', 'ACTIVE'),
('thinh@gmail.com', 'Abc@123', 'Ngô Quốc Thịnh', 'ACTIVE'),
('tram@gmail.com', 'Abc@123', 'Đinh Bích Trâm', 'ACTIVE'),
('long@gmail.com', 'Abc@123', 'Lý Hoàng Long', 'ACTIVE'),
('khoe@gmail.com', 'Abc@123', 'Trương Mạnh Khỏe', 'ACTIVE'),
('ngoc@gmail.com', 'Abc@123', 'Bùi Bảo Ngọc', 'ACTIVE'),
('phuc@gmail.com', 'Abc@123', 'Đỗ Tấn Phúc', 'ACTIVE'),
('quyen@gmail.com', 'Abc@123', 'Dương Lệ Quyên', 'ACTIVE');

--///////////////////////////////

-- 1. ROLE
INSERT INTO role (role_name) VALUES 
('ADMIN'), ('USER'), ('PREMIUM_USER');
select * from role;

-- 2. PREMIUM PLAN
INSERT INTO premium_plan (plan_name, price, duration_days, description) VALUES 
('Gói Tuần', 20000, 7, 'Gói trải nghiệm'),
('Gói Tháng', 59000, 30, 'Gói phổ biến'),
('Gói Năm', 599000, 365, 'Gói tiết kiệm');
select * from premium_plan;

-- 5. USER ROLE
INSERT INTO user_role (user_id, role_id) VALUES 
(1, 1), (2, 2), (3, 2), (4, 2), (5, 2), (6, 2), (7, 2), (8, 2), (9, 2), (10, 2),
(11, 2), (12, 2), (13, 2), (14, 2), (15, 2), (16, 2), (17, 2), (18, 2), (19, 2), (20, 2),
(21, 2), (22, 2), (23, 2), (24, 2), (25, 2), (26, 2), (27, 2), (28, 2), (29, 2), (30, 2);

--/////////////////////////////////////


-- 3. INGREDIENT
INSERT INTO ingredient (name, type, is_common) VALUES 
('Thịt gà ức', 'MEAT', true),
('Thịt bò nạc', 'MEAT',  true),
('Thịt heo ba chỉ', 'MEAT', true),
('Cá hồi', 'MEAT', false),
('Tôm sú', 'MEAT',  true),
('Trứng gà', 'OTHER', true),
('Đậu phụ', 'OTHER', true),
('Gạo tẻ', 'STARCH',  true), 
('Gạo lứt', 'STARCH',false),
('Khoai tây', 'VEGETABLE',  true),
('Khoai lang', 'VEGETABLE', true),
('Cà rốt', 'VEGETABLE',true),
('Cà chua', 'VEGETABLE',true),
('Rau muống', 'VEGETABLE',  true),
('Súp lơ xanh', 'VEGETABLE',  true),
('Cải thìa', 'VEGETABLE', true),
('Hành tây', 'VEGETABLE', true),
('Tỏi', 'SPICE',  true),
('Ớt', 'SPICE', true),
('Gừng', 'SPICE', true),
('Muối', 'SPICE', true),
('Đường', 'SPICE',  true),
('Nước mắm', 'SPICE',  true),
('Dầu ăn', 'OTHER', true), 
('Dầu hào', 'SPICE', true),
('Táo', 'FRUIT', true),
('Chuối', 'FRUIT', true),
('Cam', 'FRUIT',  true),
('Bơ', 'FRUIT', false),
('Hành lá', 'VEGETABLE', true),
('Sả tươi', 'SPICE', true),
('Giá đỗ', 'VEGETABLE', true),
('Mướp đắng', 'VEGETABLE', true),
('Nấm kim châm', 'VEGETABLE', true),
('Cá thu', 'MEAT',  true),
('Mắm tôm', 'SPICE',  true),
('Tương ớt', 'SPICE', true),
('Yến mạch', 'STARCH',false), -- Xu hướng Healthy
('Hạt chia', 'OTHER', false), -- Xu hướng Healthy
('Bún tươi', 'STARCH',  true),
('Bánh mì', 'STARCH', true), 
('Trứng', 'OTHER', true), 
('Chanh', 'SPICE', true);




--THÊM NGUYÊN LIỆU
INSERT INTO ingredient (name, type, is_common, status, keywords)
SELECT v.name, v.type, v.is_common, 'ACTIVE', v.keywords
FROM (
VALUES
('Súp lơ', 'VEGETABLE', true, 'súp lơ, bông cải xanh'),
('Đậu xanh', 'VEGETABLE', true, 'đậu xanh, đỗ xanh'),
('Cần tây', 'VEGETABLE', true, 'cần tây'),
('Táo', 'FRUIT', true, 'táo'),
('Quả mơ', 'FRUIT', false, 'mơ, quả mơ'),
('Măng tây', 'VEGETABLE', true, 'măng tây'),
('Thịt xông khói', 'MEAT', false, 'thịt xông khói, ba chỉ xông khói'),
('Bánh mì', 'STARCH', true, 'bánh mì'),
('Bánh ngọt', 'STARCH', false, 'bánh ngọt'),
('Bánh kếp', 'STARCH', false, 'bánh kếp'),
('Bánh kem', 'STARCH', false, 'bánh kem'),
('Bánh cuộn', 'STARCH', false, 'bánh cuộn'),
('Bánh quy', 'STARCH', true, 'bánh quy, quy'),
('Chuối', 'FRUIT', true, 'chuối'),
('Thịt bò', 'MEAT', true, 'thịt bò, bò'),
('Ớt chuông', 'VEGETABLE', true, 'ớt chuông'),
('Quả việt quất', 'FRUIT', false, 'việt quất, quả việt quất'),
('Xúc xích xông khói', 'MEAT', false, 'xúc xích xông khói'),
('Xúc xích', 'MEAT', true, 'xúc xích'),
('Cải thìa', 'VEGETABLE', true, 'cải thìa'),
('Bơ hộp', 'OTHER', false, 'bơ hộp, bơ'),
('Bắp cải', 'VEGETABLE', true, 'bắp cải'),
('Kẹo', 'OTHER', false, 'kẹo'),
('Ngô đóng hộp', 'STARCH', false, 'ngô đóng hộp, bắp đóng hộp'),
('Dứa đóng hộp', 'FRUIT', false, 'dứa đóng hộp, thơm đóng hộp'),
('Cá hồi đóng hộp', 'MEAT', false, 'cá hồi đóng hộp'),
('Cà rốt', 'VEGETABLE', true, 'cà rốt'),
('Hạt điều', 'OTHER', false, 'hạt điều'),
('Phô mai', 'OTHER', true, 'phô mai'),
('Quả cherry', 'FRUIT', false, 'cherry, quả cherry'),
('Thịt gà', 'MEAT', true, 'thịt gà, gà'),
('Ức gà', 'MEAT', true, 'ức gà'),
('Ớt đỏ', 'VEGETABLE', true, 'ớt đỏ'),
('Sô cô la', 'OTHER', false, 'sô cô la, chocolate'),
('Dừa', 'FRUIT', true, 'dừa'),
('Cà phê', 'OTHER', false, 'cà phê'),
('Sữa đặc', 'OTHER', true, 'sữa đặc'),
('Dầu ăn', 'OTHER', true, 'dầu ăn'),
('Ngô', 'STARCH', true, 'ngô, bắp'),
('Phô mai tươi', 'OTHER', false, 'phô mai tươi'),
('Kem', 'OTHER', false, 'kem'),
('Dưa chuột', 'VEGETABLE', true, 'dưa chuột, dưa leo'),
('Trứng', 'OTHER', true, 'trứng'),
('Cà tím', 'VEGETABLE', true, 'cà tím'),
('Cá', 'MEAT', true, 'cá'),
('Bột mì', 'STARCH', true, 'bột mì'),
('Tỏi', 'SPICE', true, 'tỏi'),
('Gừng', 'SPICE', true, 'gừng'),
('Bưởi', 'FRUIT', true, 'bưởi'),
('Nho', 'FRUIT', true, 'nho'),
('Ớt xanh', 'VEGETABLE', true, 'ớt xanh'),
('Hành tây', 'VEGETABLE', true, 'hành tây'),
('Giăm bông', 'MEAT', false, 'giăm bông, ham'),
('Nước sốt', 'SPICE', false, 'nước sốt, sốt'),
('Mứt', 'OTHER', false, 'mứt'),
('Kiwi', 'FRUIT', false, 'kiwi'),
('Đậu bắp', 'VEGETABLE', true, 'đậu bắp'),
('Tỏi tây', 'VEGETABLE', true, 'tỏi tây'),
('Chanh', 'FRUIT', true, 'chanh'),
('Xà lách', 'VEGETABLE', true, 'xà lách, rau xà lách'),
('Xoài', 'FRUIT', true, 'xoài'),
('Sốt mayonnaise', 'OTHER', false, 'mayonnaise'),
('Thịt viên', 'MEAT', false, 'thịt viên'),
('Dưa gang', 'FRUIT', false, 'dưa gang'),
('Sữa', 'OTHER', true, 'sữa'),
('Phô mai mozzarella', 'OTHER', true, 'mozzarella, phô mai mozzarella'),
('Nấm', 'VEGETABLE', true, 'nấm'),
('Mì', 'STARCH', true, 'mì'),
('Cam', 'FRUIT', true, 'cam'),
('Hàu', 'MEAT', false, 'hàu'),
('Nước lọc', 'OTHER', true, 'nước lọc'),
('Đu đủ', 'FRUIT', true, 'đu đủ'),
('Đào', 'FRUIT', true, 'đào'),
('Lạc', 'OTHER', true, 'lạc, đậu phộng'),
('Lê', 'FRUIT', true, 'lê'),
('Dứa', 'FRUIT', true, 'dứa, thơm'),
('Thịt lợn', 'MEAT', true, 'thịt lợn, thịt heo'),
('Cháo', 'STARCH', false, 'cháo'),
('Khoai tây', 'STARCH', true, 'khoai tây'),
('Bí ngô', 'VEGETABLE', true, 'bí ngô'),
('Củ cải', 'VEGETABLE', true, 'củ cải'),
('Trứng cá muối đỏ', 'OTHER', false, 'trứng cá muối đỏ'),
('Cơm', 'STARCH', true, 'cơm'),
('Rau xà lách', 'VEGETABLE', true, 'rau xà lách, xà lách'),
('Muối', 'SPICE', true, 'muối'),
('Tôm', 'MEAT', true, 'tôm'),
('Rau chân vịt', 'VEGETABLE', true, 'rau chân vịt, cải bó xôi'),
('Hành lá', 'VEGETABLE', true, 'hành lá'),
('Dâu tây', 'FRUIT', true, 'dâu tây'),
('Đường', 'SPICE', true, 'đường'),
('Khoai lang', 'STARCH', true, 'khoai lang'),
('Đậu phụ', 'OTHER', true, 'đậu phụ'),
('Cà chua', 'VEGETABLE', true, 'cà chua'),
('Cá hồi', 'MEAT', true, 'cá hồi'),
('Sữa chua', 'OTHER', true, 'sữa chua'),
('Bí xanh', 'VEGETABLE', true, 'bí xanh'),
('Mực', 'MEAT', true, 'mực'),
('Rau muống', 'VEGETABLE', true, 'rau muống'),
('Rau củ', 'VEGETABLE', false, 'rau củ'),
('Rau dền', 'VEGETABLE', true, 'rau dền'),
('Rau mồng tơi', 'VEGETABLE', true, 'rau mồng tơi'),
('Su hào', 'VEGETABLE', true, 'su hào'),
('Gạo tẻ', 'STARCH', true, 'gạo tẻ'),
('Gạo lứt', 'STARCH', true, 'gạo lứt'),
('Gạo nếp', 'STARCH', true, 'gạo nếp'),
('Dưa hấu', 'FRUIT', true, 'dưa hấu'),
('Măng tươi', 'VEGETABLE', false, 'măng tươi'),
('Thì là', 'SPICE', true, 'thì là'),
('Tiêu', 'SPICE', true, 'hạt tiêu')
) AS v(name, type, is_common, keywords)
WHERE NOT EXISTS (
	SELECT 1
	FROM ingredient i
	WHERE LOWER(i.name) = LOWER(v.name)
);

select * from ingredient;
select *from recipe;

-- 7. RECIPE: recipe_id tự sinh theo thứ tự INSERT (1..51).
INSERT INTO recipe
    (author_id, title, description, ingredients_json, steps_json,
     dish_type, cooking_time, difficulty, total_calories)
VALUES
-- Món 1: ức gà luộc 
(1, 'Ức gà', 'Món ức gà tươi ngon nhiều dinh dưỡng', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 500, "unit": "g"}, {"id": 23, "name": "Nước mắm", "qty": 30, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Làm sạch ức gà với nước", "video_url": "https://youtu.be/rT9mg2yTtxQ"}, {"step": 2, "content": "Cho lên nồi đun 20", "video_url": "https://youtu.be/bziQa6aDj7M"}, {"step": 3, "content": "Cho mắm vào", "video_url": "https://youtu.be/CD1UjgxD6S4"}, {"step": 4, "content": "Đợi 20 phút rồi cho ra đĩa", "video_url": "https://youtu.be/D3hER6C8WY8"}]'::JSONB, 'MAIN_DISH', 40, 'EASY', 250),

-- Món 2: Thịt bò xào hành tây
(1, 'Thịt bò xào hành tây', 'Thịt bò xào hành tây siêu ngon', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 400, "unit": "g"}, {"id": 17, "name": "Hành tây", "qty": 1, "unit": "củ"}, {"id": 23, "name": "Nước mắm", "qty": 30, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Sơ chế hành tây, thịt bò", "video_url": "https://youtu.be/gVXmADG_79g"}, {"step": 2, "content": "Xào hành tây gần chín", "video_url": "https://youtu.be/a5Bfi910K8I"}, {"step": 3, "content": "Cho thịt bò vào đảo kèm mắm", "video_url": "https://youtu.be/wFLnE4oKL54"}, {"step": 4, "content": "Xào khoảng 8 phút rồi cho ra đĩa", "video_url": "https://youtu.be/CKq52rdM_x0"}]'::JSONB, 'MAIN_DISH', 25, 'EASY', 450),

-- Món 3: Thịt bò xào gừng
(1,  'Thịt bò xào gừng', 'Thịt bò xào gừng',
'[{"id": 2, "name": "Thịt bò nạc", "qty": 400, "unit": "g"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 23, "name": "Nước mắm", "qty": 30, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Lạo vỏ gừng", "video_url": "https://youtu.be/Xihjny3AhpU"}, {"step": 2, "content": "Cho gừng vào xào qua trước", "video_url": "https://youtu.be/hUIdT62yiNg"}, {"step": 3, "content": "Cho thịt bò vào đảo kèm mắm", "video_url": "https://youtu.be/uaJbt9d2xDQ"}, {"step": 4, "content": "Xào khoảng 8 phút rồi cho ra đĩa", "video_url": "https://youtu.be/yJ54XF-NRMg"}]'::JSONB, 'MAIN_DISH', 20, 'MEDIUM', 480),

-- Món 4: Trứng chiên hành
(1, 'Trứng chiên hành', 'Món ăn nhanh gọn', 
'[{"id": 42, "name": "Trứng", "qty": 3, "unit": "quả"}, {"id": 30, "name": "Hành lá", "qty": 2, "unit": "nhánh"}, {"id": 21, "name": "Muối", "qty": 1, "unit": "thìa"}, {"id": 24, "name": "Dầu ăn", "qty": 5, "unit": "ml"} ]'::JSONB,
'[{"step": 1, "content": "Đánh trứng kèm hành lá và muối", "video_url": "https://youtu.be/XkviW1edLko"}, {"step": 2, "content": "Cho dầu ăn vào chờ tầm 2 phút", "video_url": "https://youtu.be/duNESiZ3CLQ"}, {"step": 3, "content": "Cho trứng vào chảo", "video_url": "https://youtu.be/Q2ol08PrgP8"}, {"step": 4, "content": "Chờ 2 phút rồi lật trứng", "video_url": "https://youtu.be/jNl3Q55U434"}, {"step": 5, "content": "Chờ thêm 2 phút rồi cho ra đĩa", "video_url": "https://youtu.be/U3HzILvXlQc"}]'::JSONB, 'SIDE_DISH', 10, 'EASY', 220),

-- Món 5: Cá hồi áp chảo
(1, 'Cá hồi áp chảo', 'Món ăn sang trọng', 
'[{"id": 4, "name": "Cá hồi", "qty": 200, "unit": "g"}, {"id": 43, "name": "Chanh", "qty": 0.5, "unit": "quả"}, {"id": 24, "name": "Dầu ăn", "qty": 5, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Cho dầu ăn vào đợi khoảng 1 phút", "video_url": "https://youtu.be/RKi6S1cbBsc"}, {"step": 2, "content": "Cho cá vào áp chảo", "video_url": "https://youtu.be/Ve9Pz2SzQh8"}, {"step": 3, "content": "Chờ khoảng 2 phút rồi lật lại", "video_url": "https://youtu.be/TV7ICZyCQV0"}, {"step": 4, "content": "Chờ 2 phút cho chín rồi mang ra đĩa và vắt chanh", "video_url": "https://youtu.be/PcBkSqLFc1E"}]'::JSONB, 'MAIN_DISH', 15, 'MEDIUM', 350),

-- Món 6: Thịt bò hầm cà rốt
(1, 'Bò hầm cà rốt', 'Món bò hầm mềm', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 500, "unit": "g"}, {"id": 12, "name": "Cà rốt", "qty": 2, "unit": "củ"}, {"id": 21, "name": "Muối", "qty": 1, "unit": "thìa"}]'::JSONB,
'[{"step": 1, "content": "Ướp bò với muối tầm 30 đến 40 phút", "video_url": "https://youtu.be/chaBQiAKD2k"}, {"step": 2, "content": "Hầm với cà rốt tầm 2 đến 3 tiếng cho nhừ", "video_url": "https://youtu.be/lg64KkDSB38"}]'::JSONB, 'MAIN_DISH', 90, 'HARD', 520),

-- Món 7: Salad cà rốt chanh
(1, 'Salad cà rốt chanh', 'Món khai vị giảm cân', 
'[{"id": 12, "name": "Cà rốt", "qty": 2, "unit": "củ"}, {"id": 43, "name": "Chanh", "qty": 0.5, "unit": "quả"}]'::JSONB,
'[{"step": 1, "content": "Lạo sạch cà rốt và rửa sạch", "video_url": "https://youtu.be/eGwKUWf88yM"}, {"step": 2, "content": "Bào sợi cà rốt", "video_url": "https://youtu.be/hCMWSCBQzXA"}, {"step": 3, "content": "Trộn nước cốt chanh", "video_url": "https://youtu.be/GZX8bs1HiKw"}]'::JSONB, 'SIDE_DISH', 10, 'EASY', 100),

-- Món 8: Nước chanh gừng
(1, 'Nước chanh gừng', 'Thức uống giải cảm', 
'[{"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"},  {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}]'::JSONB,
'[{"step": 1, "content": "Giã gừng", "video_url": "https://youtu.be/g2CQHx2KI8M"}, {"step": 2, "content": "Pha nước chanh", "video_url": "https://youtu.be/7BMfebivJNc"}, {"step": 3, "content": "Cho gừng vào nước chanh", "video_url": "https://youtu.be/2uv9OPpkjp8"}]'::JSONB, 'DRINK', 5, 'EASY', 80),

-- Món 9: Đậu rán
(1, 'Đậu rán', 'Món ăn đơn giản nhưng ngon siêu cấp', 
'[{"id": 7, "name": "Đậu phụ", "qty": 3, "unit": "cái"}, {"id": 24, "name": "Dầu ăn", "qty": 5, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Cắt đậu thành miếng vuông hoặc lát 3cm", "video_url": "https://youtu.be/NNAdfRNE97Q"}, {"step": 2, "content": "Cho dầu ăn vào chảo chờ tầm 1 phút", "video_url": "https://youtu.be/kYfyy9s235k"}, {"step": 3, "content": "Cho đậu vào rán và lật khi chín", "video_url": "https://youtu.be/jNMFum3DRM8"}]'::JSONB, 'MAIN_DISH', 30, 'EASY', 150),

-- Món 10: Bún đậu mắm tôm
(1, 'Bún đậu mắm tôm', 'Món bún đậu như tên', 
'[{"id": 7, "name": "Đậu phụ", "qty": 5, "unit": "cái"}, {"id": 24, "name": "Dầu ăn", "qty": 10, "unit": "ml"}, {"id": 36, "name": "Mắm tôm", "qty": 15, "unit": "ml"}, {"id": 40, "name": "Bún tươi", "qty": 1, "unit": "cân"}]'::JSONB,
'[{"step": 1, "content": "Cắt đậu thành miếng vuông hoặc lát 3cm", "video_url": "https://youtu.be/SGsuw34PROQ"}, {"step": 2, "content": "Cho dầu ăn vào chảo chờ tầm 1 phút", "video_url": "https://youtu.be/D19l5A_z1Mk"}, {"step": 3, "content": "Cho đậu vào rán và lật khi chín", "video_url": "https://youtu.be/z89y7oAXfbg"}, {"step": 4, "content": "Bày ra đĩa kèm mắm tôm và bún", "video_url": "https://youtu.be/kqZFKPUvRsA"}]'::JSONB, 'MAIN_DISH', 15, 'EASY', 420),

-- Món 11: Salad gà cà rốt
(1, 'Salad gà cà rốt', 'Món ăn giàu protein và chất xơ', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 300, "unit": "g"}, {"id": 12, "name": "Cà rốt", "qty": 1, "unit": "củ"}, {"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"}]'::JSONB,
'[{"step": 1, "content": "Luộc chín ức gà và xé nhỏ"}, {"step": 2, "content": "Cà rốt bào sợi mỏng"}, {"step": 3, "content": "Trộn đều gà, cà rốt với nước cốt chanh và chút muối"}]'::JSONB, 'SIDE_DISH', 25, 'EASY', 210),

-- Món 12: Bò xào hành tây cà chua
(1, 'Bò xào hành tây cà chua', 'Vị chua nhẹ của cà chua kết hợp thịt bò mềm', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 300, "unit": "g"}, {"id": 17, "name": "Hành tây", "qty": 1, "unit": "củ"}, {"id": 13, "name": "Cà chua", "qty": 2, "unit": "quả"}, {"id": 23, "name": "Nước mắm", "qty": 20, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Thái mỏng thịt bò, bổ múi cau hành tây và cà chua"}, {"step": 2, "content": "Xào thịt bò nhanh tay với lửa lớn rồi để riêng"}, {"step": 3, "content": "Xào hành tây và cà chua chín tới"}, {"step": 4, "content": "Cho thịt bò vào đảo lại, nêm mắm và tắt bếp"}]'::JSONB, 'MAIN_DISH', 20, 'EASY', 380),

-- Món 13: Đậu phụ sốt cà chua hành lá
(1, 'Đậu phụ sốt cà chua', 'Món ăn gia đình phổ biến', 
'[{"id": 7, "name": "Đậu phụ", "qty": 4, "unit": "miếng"}, {"id": 13, "name": "Cà chua", "qty": 3, "unit": "quả"}, {"id": 30, "name": "Hành lá", "qty": 2, "unit": "nhánh"}, {"id": 24, "name": "Dầu ăn", "qty": 10, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Rán vàng đậu phụ"}, {"step": 2, "content": "Đun cà chua với chút nước thành sốt sệt"}, {"step": 3, "content": "Cho đậu vào om cùng sốt trong 5 phút"}, {"step": 4, "content": "Rắc hành lá lên trên"}]'::JSONB, 'MAIN_DISH', 20, 'EASY', 260),

-- Món 14: Canh trứng cà chua
(1, 'Canh trứng cà chua', 'Nhanh gọn và đủ chất', 
'[{"id": 42, "name": "Trứng", "qty": 2, "unit": "quả"}, {"id": 13, "name": "Cà chua", "qty": 2, "unit": "quả"}, {"id": 30, "name": "Hành lá", "qty": 1, "unit": "nhánh"}, {"id": 21, "name": "Muối", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Xào cà chua mềm rồi thêm 500ml nước đun sôi"}, {"step": 2, "content": "Đánh tan trứng, đổ từ từ vào nồi nước đang sôi"}, {"step": 3, "content": "Nêm muối và hành lá rồi tắt bếp ngay"}]'::JSONB, 'SOUP', 10, 'EASY', 150),

-- Món 15: Cá hồi áp chảo sốt gừng
(1, 'Cá hồi áp chảo sốt gừng', 'Món ăn cao cấp bổ sung Omega-3', 
'[{"id": 4, "name": "Cá hồi", "qty": 250, "unit": "g"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 23, "name": "Nước mắm", "qty": 10, "unit": "ml"}, {"id": 24, "name": "Dầu ăn", "qty": 5, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Gừng thái sợi nhỏ"}, {"step": 2, "content": "Áp chảo cá hồi mỗi mặt 2 phút"}, {"step": 3, "content": "Phi thơm gừng với mắm rồi rưới lên cá"}]'::JSONB, 'MAIN_DISH', 15, 'MEDIUM', 320),

-- Món 16: Bún xào thịt bò hành tây
(1, 'Bún xào thịt bò', 'Bữa sáng nhanh gọn', 
'[{"id": 40, "name": "Bún tươi", "qty": 300, "unit": "g"}, {"id": 2, "name": "Thịt bò nạc", "qty": 150, "unit": "g"}, {"id": 17, "name": "Hành tây", "qty": 0.5, "unit": "củ"}, {"id": 24, "name": "Dầu ăn", "qty": 10, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Xào thịt bò với hành tây cho chín tới"}, {"step": 2, "content": "Cho bún vào chảo đảo nhẹ cùng gia vị"}, {"step": 3, "content": "Trình bày ra đĩa và dùng nóng"}]'::JSONB, 'MAIN_DISH', 15, 'EASY', 450),

-- Món 17: Trứng cuộn hành lá
(1, 'Trứng cuộn hành lá', 'Đơn giản nhưng đẹp mắt', 
'[{"id": 42, "name": "Trứng", "qty": 3, "unit": "quả"}, {"id": 30, "name": "Hành lá", "qty": 2, "unit": "nhánh"}, {"id": 21, "name": "Muối", "qty": 2, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Đánh tan trứng với hành lá và muối"}, {"step": 2, "content": "Đổ một lớp mỏng trứng vào chảo, cuộn dần lại"}, {"step": 3, "content": "Thái miếng vừa ăn"}]'::JSONB, 'SIDE_DISH', 10, 'EASY', 200),

-- Món 18: Canh cá hồi cà chua gừng
(1, 'Canh cá hồi gừng', 'Ấm bụng cho ngày lạnh', 
'[{"id": 4, "name": "Cá hồi", "qty": 200, "unit": "g"}, {"id": 13, "name": "Cà chua", "qty": 2, "unit": "quả"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 30, "name": "Hành lá", "qty": 1, "unit": "nhánh"}]'::JSONB,
'[{"step": 1, "content": "Cá hồi cắt miếng vuông nhỏ"}, {"step": 2, "content": "Đun sôi nước với gừng và cà chua"}, {"step": 3, "content": "Cho cá vào đun thêm 3 phút, rắc hành lá"}]'::JSONB, 'SOUP', 20, 'MEDIUM', 280),

-- Món 19: Đậu phụ hầm cà rốt
(1, 'Đậu phụ hầm cà rốt', 'Món hầm chay thanh đạm', 
'[{"id": 7, "name": "Đậu phụ", "qty": 3, "unit": "miếng"}, {"id": 12, "name": "Cà rốt", "qty": 1, "unit": "củ"}, {"id": 21, "name": "Muối", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Cắt miếng đậu phụ và cà rốt"}, {"step": 2, "content": "Cho vào nồi cùng chút nước và muối"}, {"step": 3, "content": "Hầm nhỏ lửa 15 phút cho cà rốt mềm"}]'::JSONB, 'MAIN_DISH', 25, 'EASY', 180),

-- Món 20: Ức gà áp chảo chanh gừng
(1, 'Gà áp chảo chanh gừng', 'Ức gà thơm mùi chanh gừng', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 300, "unit": "g"}, {"id": 43, "name": "Chanh", "qty": 0.5, "unit": "quả"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 24, "name": "Dầu ăn", "qty": 5, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Ướp gà với gừng băm và cốt chanh"}, {"step": 2, "content": "Áp chảo gà với lửa vừa cho đến khi vàng đều 2 mặt"}]'::JSONB, 'MAIN_DISH', 20, 'EASY', 290),

-- Món 21: Ức gà sốt mắm tôm gừng
(1, 'Ức gà sốt mắm tôm gừng', 'Sự kết hợp độc đáo giữa ức gà và vị đậm đà của mắm tôm', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 400, "unit": "g"}, {"id": 36, "name": "Mắm tôm", "qty": 20, "unit": "ml"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 22, "name": "Đường", "qty": 10, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Thái gà miếng vuông, gừng băm nhỏ"}, {"step": 2, "content": "Pha hỗn hợp mắm tôm, đường, gừng và chút nước"}, {"step": 3, "content": "Xào gà săn lại rồi đổ hỗn hợp sốt vào om"}, {"step": 4, "content": "Đun đến khi sốt sệt lại bao quanh miếng gà"}]'::JSONB, 'MAIN_DISH', 25, 'MEDIUM', 310),

-- Món 22: Cá hồi kho tộ hành gừng
(1, 'Cá hồi kho tộ', 'Cá hồi kho đậm đà kiểu miền Tây', 
'[{"id": 4, "name": "Cá hồi", "qty": 300, "unit": "g"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 23, "name": "Nước mắm", "qty": 30, "unit": "ml"}, {"id": 30, "name": "Hành lá", "qty": 2, "unit": "nhánh"}, {"id": 129, "name": "Tiêu", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Ướp cá với mắm, tiêu, gừng thái sợi"}, {"step": 2, "content": "Cho cá vào nồi đất, thêm ít nước"}, {"step": 3, "content": "Kho lửa nhỏ cho đến khi nước cạn còn 1/3"}, {"step": 4, "content": "Rắc hành lá và tiêu lên trên"}]'::JSONB, 'MAIN_DISH', 30, 'MEDIUM', 380),

-- Món 23: Bún bò Nam Bộ (giản lược)
(1, 'Bún bò xào hành tây', 'Món bún trộn khô thơm ngon', 
'[{"id": 40, "name": "Bún tươi", "qty": 400, "unit": "g"}, {"id": 2, "name": "Thịt bò nạc", "qty": 200, "unit": "g"}, {"id": 17, "name": "Hành tây", "qty": 1, "unit": "củ"}, {"id": 24, "name": "Dầu ăn", "qty": 10, "unit": "ml"}, {"id": 23, "name": "Nước mắm", "qty": 15, "unit": "ml"}, {"id": 22, "name": "Đường", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Thái mỏng thịt bò, xào nhanh với hành tây"}, {"step": 2, "content": "Pha nước mắm chua ngọt với chanh và đường"}, {"step": 3, "content": "Cho bún vào tô, xếp bò lên trên"}, {"step": 4, "content": "Rưới nước mắm và trộn đều"}]'::JSONB, 'MAIN_DISH', 20, 'EASY', 420),

-- Món 24: Đậu phụ tẩm hành
(1, 'Đậu phụ tẩm hành', 'Món ăn giản dị nhưng cực trôi cơm', 
'[{"id": 7, "name": "Đậu phụ", "qty": 5, "unit": "miếng"}, {"id": 30, "name": "Hành lá", "qty": 5, "unit": "nhánh"}, {"id": 23, "name": "Nước mắm", "qty": 20, "unit": "ml"}, {"id": 24, "name": "Dầu ăn", "qty": 15, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Thái hành lá thật nhỏ, cho vào bát mắm pha loãng"}, {"step": 2, "content": "Rán vàng đậu phụ"}, {"step": 3, "content": "Gắp đậu vừa rán xong nhúng ngay vào bát mắm hành"}, {"step": 4, "content": "Xếp ra đĩa"}]'::JSONB, 'SIDE_DISH', 15, 'EASY', 190),

-- Món 25: Canh chua cá hồi cà rốt
(1, 'Canh chua cá hồi', 'Vị chua từ chanh và ngọt từ cá hồi', 
'[{"id": 4, "name": "Cá hồi", "qty": 200, "unit": "g"}, {"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"}, {"id": 13, "name": "Cà chua", "qty": 2, "unit": "quả"}, {"id": 12, "name": "Cà rốt", "qty": 1, "unit": "củ"}]'::JSONB,
'[{"step": 1, "content": "Nấu sôi nước, cho cà rốt và cà chua vào trước"}, {"step": 2, "content": "Cho cá hồi vào đun sôi lại tầm 3 phút"}, {"step": 3, "content": "Tắt bếp rồi mới vắt nước cốt chanh để không bị đắng"}, {"step": 4, "content": "Nêm mắm vừa ăn"}]'::JSONB, 'SOUP', 25, 'MEDIUM', 250),

-- Món 26: Trứng đúc đậu phụ hành lá
(1, 'Trứng đúc đậu phụ', 'Món ăn mềm mại, giàu protein', 
'[{"id": 42, "name": "Trứng", "qty": 3, "unit": "quả"}, {"id": 7, "name": "Đậu phụ", "qty": 1, "unit": "miếng"}, {"id": 30, "name": "Hành lá", "qty": 2, "unit": "nhánh"}, {"id": 21, "name": "Muối", "qty": 2, "unit": "g"}, {"id": 129, "name": "Tiêu", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Dằm nát đậu phụ, trộn đều với trứng và hành lá"}, {"step": 2, "content": "Nêm muối và tiêu"}, {"step": 3, "content": "Cho vào chảo chiên vàng đều hai mặt"}, {"step": 4, "content": "Cắt thành miếng tam giác đẹp mắt"}]'::JSONB, 'MAIN_DISH', 15, 'EASY', 230),

-- Món 27: Thịt bò hầm gừng  mắm tôm
(1, 'Bò kho mắm tôm gừng', 'Món hầm đậm đà, lạ miệng', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 500, "unit": "g"}, {"id": 36, "name": "Mắm tôm", "qty": 15, "unit": "ml"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 22, "name": "Đường", "qty": 10, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Thái bò miếng dày, ướp gừng và mắm tôm"}, {"step": 2, "content": "Xào săn bò rồi thêm nước ngập mặt thịt"}, {"step": 3, "content": "Hầm đến khi thịt mềm và nước sốt sánh lại"}, {"step": 4, "content": "Ăn kèm với bún tươi rất ngon"}]'::JSONB, 'MAIN_DISH', 60, 'HARD', 510),

-- Món 28: Salad cà chua hành tây chanh đường
(1, 'Salad hành tây cà chua', 'Món kèm chống ngán', 
'[{"id": 17, "name": "Hành tây", "qty": 1, "unit": "củ"}, {"id": 13, "name": "Cà chua", "qty": 2, "unit": "quả"}, {"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"}, {"id": 22, "name": "Đường", "qty": 15, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Hành tây thái mỏng ngâm nước đá cho bớt hăng"}, {"step": 2, "content": "Cà chua thái lát"}, {"step": 3, "content": "Trộn hỗn hợp nước cốt chanh, đường"}, {"step": 4, "content": "Đổ vào rau củ trộn đều"}]'::JSONB, 'APPETIZER', 10, 'EASY', 120),

-- Món 29: Ức gà rang gừng mắm
(1, 'Gà rang gừng', 'Món ăn truyền thống của gia đình Việt', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 400, "unit": "g"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 23, "name": "Nước mắm", "qty": 25, "unit": "ml"}, {"id": 24, "name": "Dầu ăn", "qty": 10, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Ức gà thái miếng vừa ăn, gừng thái sợi"}, {"step": 2, "content": "Phi thơm gừng với dầu ăn"}, {"step": 3, "content": "Cho gà vào xào săn, nêm mắm đậm vị"}, {"step": 4, "content": "Rang đến khi cháy cạnh thơm lừng"}]'::JSONB, 'MAIN_DISH', 20, 'EASY', 340),

-- Món 30: Bún đậu mắm tôm chanh đường
(1, 'Bún đậu mắm tôm đầy đủ', 'Nâng cấp từ món bún đậu cơ bản', 
'[{"id": 40, "name": "Bún tươi", "qty": 500, "unit": "g"}, {"id": 7, "name": "Đậu phụ", "qty": 4, "unit": "miếng"}, {"id": 36, "name": "Mắm tôm", "qty": 20, "unit": "ml"}, {"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"}, {"id": 22, "name": "Đường", "qty": 10, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Rán đậu phụ vàng giòn"}, {"step": 2, "content": "Pha mắm tôm với đường và nước cốt chanh, đánh bông lên"}, {"step": 3, "content": "Cắt bún và đậu ra đĩa"}, {"step": 4, "content": "Chấm kèm mắm tôm đã pha"}]'::JSONB, 'MAIN_DISH', 15, 'EASY', 450),

-- Món 31: Ức gà kho sả ớt
(1, 'Ức gà kho sả ớt', 'Món ăn đậm đà, cay nồng bắt cơm', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 400, "unit": "g"}, {"id": 31, "name": "Sả tươi", "qty": 3, "unit": "củ"}, {"id": 19, "name": "Ớt", "qty": 2, "unit": "quả"}, {"id": 23, "name": "Nước mắm", "qty": 20, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Gà thái miếng vừa ăn, sả và ớt băm nhỏ"}, {"step": 2, "content": "Phi thơm sả ớt với dầu ăn"}, {"step": 3, "content": "Cho gà vào xào săn, nêm mắm và chút đường"}, {"step": 4, "content": "Kho lửa nhỏ đến khi gà thấm vị và khô lại"}]'::JSONB, 'MAIN_DISH', 25, 'EASY', 320),

-- Món 32: Cá hồi sốt tiêu đen
(1, 'Cá hồi sốt tiêu đen', 'Vị tiêu thơm nồng quyện cùng cá hồi béo', 
'[{"id": 4, "name": "Cá hồi", "qty": 250, "unit": "g"}, {"id": 129, "name": "Tiêu", "qty": 10, "unit": "g"}, {"id": 23, "name": "Nước mắm", "qty": 10, "unit": "ml"}, {"id": 24, "name": "Dầu ăn", "qty": 10, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Áp chảo cá hồi chín tới rồi để riêng"}, {"step": 2, "content": "Giã dập tiêu, phi thơm với dầu ăn và mắm"}, {"step": 3, "content": "Rưới hỗn hợp sốt tiêu lên miếng cá"}, {"step": 4, "content": "Ăn kèm hành tây xào nếu thích"}]'::JSONB, 'MAIN_DISH', 15, 'MEDIUM', 350),

-- Món 33: Bún mắm tôm thịt bò (Biến tấu)
(1, 'Bún bò chấm mắm tôm', 'Sự kết hợp lạ miệng nhưng cực cuốn', 
'[{"id": 40, "name": "Bún tươi", "qty": 400, "unit": "g"}, {"id": 2, "name": "Thịt bò nạc", "qty": 200, "unit": "g"}, {"id": 36, "name": "Mắm tôm", "qty": 15, "unit": "ml"}, {"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"}]'::JSONB,
'[{"step": 1, "content": "Thịt bò luộc chín thái lát mỏng"}, {"step": 2, "content": "Pha mắm tôm với chanh, đường và ớt băm"}, {"step": 3, "content": "Xếp bún và bò ra đĩa"}, {"step": 4, "content": "Chấm bò và bún với mắm tôm"}]'::JSONB, 'MAIN_DISH', 20, 'EASY', 400),

-- Món 34: Canh bò hầm sả gừng
(1, 'Canh bò hầm sả gừng', 'Giải cảm và làm ấm cơ thể', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 300, "unit": "g"}, {"id": 31, "name": "Sả tươi", "qty": 2, "unit": "củ"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 21, "name": "Muối", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Sả đập dập, gừng thái lát, bò thái miếng vuông"}, {"step": 2, "content": "Đun sôi nước, cho sả và gừng vào trước"}, {"step": 3, "content": "Cho bò vào hầm lửa nhỏ 40 phút"}, {"step": 4, "content": "Nêm muối vừa ăn"}]'::JSONB, 'SOUP', 50, 'MEDIUM', 330),

-- Món 35: Đậu phụ xào sả ớt
(1, 'Đậu phụ xào sả ớt', 'Món chay bình dân nhưng đậm đà', 
'[{"id": 7, "name": "Đậu phụ", "qty": 4, "unit": "miếng"}, {"id": 31, "name": "Sả tươi", "qty": 3, "unit": "củ"}, {"id": 19, "name": "Ớt", "qty": 1, "unit": "quả"}, {"id": 23, "name": "Nước mắm", "qty": 15, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Đậu phụ thái miếng nhỏ, rán vàng"}, {"step": 2, "content": "Băm nhỏ sả ớt và phi thơm"}, {"step": 3, "content": "Cho đậu đã rán vào đảo cùng sả ớt và mắm"}, {"step": 4, "content": "Đảo đến khi đậu thấm gia vị"}]'::JSONB, 'SIDE_DISH', 20, 'EASY', 220),

-- Món 36: Trứng chiên sả
(1, 'Trứng chiên sả ớt', 'Hương vị mới lạ cho món trứng quen thuộc', 
'[{"id": 42, "name": "Trứng", "qty": 3, "unit": "quả"}, {"id": 31, "name": "Sả tươi", "qty": 1, "unit": "củ"}, {"id": 30, "name": "Hành lá", "qty": 1, "unit": "nhánh"}, {"id": 21, "name": "Muối", "qty": 2, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Sả băm thật nhuyễn, hành lá thái nhỏ"}, {"step": 2, "content": "Đánh tan trứng với sả, hành và muối"}, {"step": 3, "content": "Chiên vàng đều hai mặt trên chảo dầu nóng"}]'::JSONB, 'SIDE_DISH', 10, 'EASY', 215),

-- Món 37: Salad cá hồi chanh sả
(1, 'Salad cá hồi tái chanh', 'Món khai vị tươi mát kiểu Thái', 
'[{"id": 4, "name": "Cá hồi", "qty": 200, "unit": "g"}, {"id": 43, "name": "Chanh", "qty": 2, "unit": "quả"}, {"id": 31, "name": "Sả tươi", "qty": 2, "unit": "củ"}, {"id": 19, "name": "Ớt", "qty": 1, "unit": "quả"}]'::JSONB,
'[{"step": 1, "content": "Cá hồi thái lát mỏng"}, {"step": 2, "content": "Sả thái lát mỏng như tờ giấy, ớt băm nhỏ"}, {"step": 3, "content": "Trộn cá với nước cốt chanh để 5 phút cho tái"}, {"step": 4, "content": "Thêm sả, ớt và chút đường vào trộn đều"}]'::JSONB, 'APPETIZER', 15, 'HARD', 240),

-- Món 38: Ức gà hầm cà rốt tiêu xanh
(1, 'Gà hầm cà rốt tiêu', 'Món hầm bổ dưỡng cho trẻ nhỏ', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 400, "unit": "g"}, {"id": 12, "name": "Cà rốt", "qty": 2, "unit": "củ"}, {"id": 129, "name": "Tiêu", "qty": 5, "unit": "g"}, {"id": 21, "name": "Muối", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Gà thái miếng, cà rốt cắt khoanh"}, {"step": 2, "content": "Cho gà và cà rốt vào nồi hầm với nước"}, {"step": 3, "content": "Nêm muối và thật nhiều tiêu"}, {"step": 4, "content": "Hầm đến khi cà rốt mềm nhừ"}]'::JSONB, 'SOUP', 35, 'MEDIUM', 290),

-- Món 39: Bún trộn mắm mặn hành phi
(1, 'Bún trộn mắm hành', 'Món ăn nhanh khi bận rộn', 
'[{"id": 40, "name": "Bún tươi", "qty": 400, "unit": "g"}, {"id": 30, "name": "Hành lá", "qty": 5, "unit": "nhánh"}, {"id": 23, "name": "Nước mắm", "qty": 20, "unit": "ml"}, {"id": 24, "name": "Dầu ăn", "qty": 20, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Làm mỡ hành bằng cách đổ dầu sôi vào hành lá thái nhỏ"}, {"step": 2, "content": "Pha mắm với đường và ớt"}, {"step": 3, "content": "Cho bún vào bát, rưới mỡ hành và nước mắm"}, {"step": 4, "content": "Trộn đều và thưởng thức"}]'::JSONB, 'MAIN_DISH', 5, 'EASY', 310),

-- Món 40: Bò xào sả ớt
(1, 'Bò xào sả ớt', 'Cực kỳ đưa cơm', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 300, "unit": "g"}, {"id": 31, "name": "Sả tươi", "qty": 4, "unit": "củ"}, {"id": 19, "name": "Ớt", "qty": 2, "unit": "quả"}, {"id": 23, "name": "Nước mắm", "qty": 15, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Thái mỏng thịt bò, băm nhỏ sả ớt"}, {"step": 2, "content": "Phi thơm sả ớt, cho bò vào xào lửa lớn"}, {"step": 3, "content": "Nêm mắm vừa ăn ngay khi bò còn tái"}, {"step": 4, "content": "Tắt bếp khi bò vừa chín tới"}]'::JSONB, 'MAIN_DISH', 15, 'EASY', 370),

-- Món 41: Bún cá hồi sả ớt (Món nước đậm đà)
(1, 'Bún cá hồi sả ớt', 'Sự kết hợp giữa vị béo của cá và mùi thơm của sả', 
'[{"id": 4, "name": "Cá hồi", "qty": 200, "unit": "g"}, {"id": 40, "name": "Bún tươi", "qty": 400, "unit": "g"}, {"id": 31, "name": "Sả tươi", "qty": 2, "unit": "củ"}, {"id": 19, "name": "Ớt", "qty": 1, "unit": "quả"}, {"id": 23, "name": "Nước mắm", "qty": 15, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Cá hồi thái miếng vừa ăn, áp chảo sơ với sả băm"}, {"step": 2, "content": "Nấu nước dùng với sả đập dập và ớt"}, {"step": 3, "content": "Cho bún ra bát, xếp cá lên và chan nước dùng"}, {"step": 4, "content": "Nêm thêm mắm cho vừa miệng"}]'::JSONB, 'MAIN_DISH', 25, 'MEDIUM', 380),

-- Món 42: Trứng hấp cà chua đậu phụ (Món mềm cho người già/trẻ em)
(1, 'Trứng hấp đậu phụ cà chua', 'Món hấp thanh đạm, giữ nguyên dưỡng chất', 
'[{"id": 42, "name": "Trứng", "qty": 3, "unit": "quả"}, {"id": 7, "name": "Đậu phụ", "qty": 1, "unit": "miếng"}, {"id": 13, "name": "Cà chua", "qty": 1, "unit": "quả"}, {"id": 21, "name": "Muối", "qty": 3, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Đậu phụ dằm nhuyễn, cà chua thái hạt lựu"}, {"step": 2, "content": "Đánh tan trứng với đậu, cà chua và muối"}, {"step": 3, "content": "Cho hỗn hợp vào bát, đem hấp cách thủy 15 phút"}]'::JSONB, 'SIDE_DISH', 20, 'EASY', 190),

-- Món 43: Bò xào gừng sả tiêu (Món nhậu hoặc ăn cơm)
(1, 'Bò xào ngũ vị', 'Thịt bò quyện mùi gừng, sả và tiêu nồng', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 300, "unit": "g"}, {"id": 20, "name": "Gừng", "qty": 0.5, "unit": "củ"}, {"id": 31, "name": "Sả tươi", "qty": 2, "unit": "củ"}, {"id": 129, "name": "Tiêu", "qty": 5, "unit": "g"}, {"id": 24, "name": "Dầu ăn", "qty": 10, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Thịt bò thái mỏng ướp với gừng, sả băm và tiêu"}, {"step": 2, "content": "Đun nóng dầu ăn, xào bò với lửa thật lớn"}, {"step": 3, "content": "Đảo nhanh tay trong 3-5 phút rồi tắt bếp"}]'::JSONB, 'MAIN_DISH', 15, 'EASY', 350),

-- Món 44: Salad cà rốt chanh đường mắm tôm (Kiểu nộm)
(1, 'Nộm cà rốt mắm tôm', 'Vị chua cay mặn ngọt đặc trưng', 
'[{"id": 12, "name": "Cà rốt", "qty": 2, "unit": "củ"}, {"id": 36, "name": "Mắm tôm", "qty": 10, "unit": "ml"}, {"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"}, {"id": 22, "name": "Đường", "qty": 15, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Cà rốt bào sợi, bóp muối rồi rửa sạch, để ráo"}, {"step": 2, "content": "Pha sốt trộn: mắm tôm, cốt chanh, đường và ớt"}, {"step": 3, "content": "Trộn sốt vào cà rốt và để thấm 10 phút"}]'::JSONB, 'APPETIZER', 15, 'MEDIUM', 110),

-- Món 45: Canh ức gà hầm cà chua hành lá
(1, 'Canh gà cà chua', 'Món canh nhẹ nhàng cho bữa tối', 
'[{"id": 1, "name": "Thịt gà ức", "qty": 200, "unit": "g"}, {"id": 13, "name": "Cà chua", "qty": 2, "unit": "quả"}, {"id": 30, "name": "Hành lá", "qty": 1, "unit": "nhánh"}, {"id": 21, "name": "Muối", "qty": 5, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Gà thái miếng nhỏ, cà chua bổ múi cau"}, {"step": 2, "content": "Xào cà chua với dầu ăn, thêm nước vào đun sôi"}, {"step": 3, "content": "Cho gà vào nấu chín, nêm muối vừa ăn"}, {"step": 4, "content": "Rắc hành lá rồi tắt bếp"}]'::JSONB, 'SOUP', 15, 'EASY', 170),

-- Món 46: Bún trộn cá hồi áp chảo
(1, 'Bún trộn cá hồi healthy', 'Món ăn ít dầu mỡ, tốt cho tim mạch', 
'[{"id": 4, "name": "Cá hồi", "qty": 200, "unit": "g"}, {"id": 40, "name": "Bún tươi", "qty": 300, "unit": "g"}, {"id": 43, "name": "Chanh", "qty": 0.5, "unit": "quả"}, {"id": 23, "name": "Nước mắm", "qty": 10, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Cá hồi áp chảo chín vàng hai mặt, xé nhỏ"}, {"step": 2, "content": "Pha nước mắm chanh đường"}, {"step": 3, "content": "Cho bún vào bát, xếp cá lên và rưới nước mắm"}]'::JSONB, 'MAIN_DISH', 20, 'MEDIUM', 360),

-- Món 47: Đậu phụ sốt sả ớt mắm tôm
(1, 'Đậu phụ sốt mắm tôm sả', 'Hương vị bùng nổ, rất bắt cơm', 
'[{"id": 7, "name": "Đậu phụ", "qty": 4, "unit": "miếng"}, {"id": 36, "name": "Mắm tôm", "qty": 20, "unit": "ml"}, {"id": 31, "name": "Sả tươi", "qty": 2, "unit": "củ"}, {"id": 19, "name": "Ớt", "qty": 1, "unit": "quả"}]'::JSONB,
'[{"step": 1, "content": "Đậu phụ rán vàng các mặt"}, {"step": 2, "content": "Phi thơm sả ớt, cho mắm tôm vào đun sôi nhẹ"}, {"step": 3, "content": "Cho đậu đã rán vào đảo đều cho thấm sốt"}]'::JSONB, 'MAIN_DISH', 15, 'EASY', 240),

-- Món 48: Bò hầm cà rốt tiêu đen (Nấu kỹ)
(1, 'Bò sốt tiêu cà rốt', 'Thịt bò mềm nhừ, vị tiêu cay ấm', 
'[{"id": 2, "name": "Thịt bò nạc", "qty": 500, "unit": "g"}, {"id": 12, "name": "Cà rốt", "qty": 2, "unit": "củ"}, {"id": 129, "name": "Tiêu", "qty": 10, "unit": "g"}, {"id": 22, "name": "Đường", "qty": 10, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Bò cắt miếng vuông, ướp với nhiều tiêu và đường"}, {"step": 2, "content": "Xào săn bò rồi hầm cùng cà rốt trong nồi áp suất hoặc 1 tiếng bếp thường"}, {"step": 3, "content": "Nêm mắm muối vừa ăn khi bò đã mềm"}]'::JSONB, 'MAIN_DISH', 60, 'HARD', 490),

-- Món 49: Trứng xào cà chua hành tây
(1, 'Trứng xào tổng hợp', 'Món ăn màu sắc, dễ làm', 
'[{"id": 42, "name": "Trứng", "qty": 3, "unit": "quả"}, {"id": 13, "name": "Cà chua", "qty": 1, "unit": "quả"}, {"id": 17, "name": "Hành tây", "qty": 0.5, "unit": "củ"}, {"id": 21, "name": "Muối", "qty": 2, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Hành tây thái nhỏ, cà chua bổ múi cau"}, {"step": 2, "content": "Xào hành tây và cà chua chín tới"}, {"step": 3, "content": "Đổ trứng vào đảo đều đến khi trứng chín kết dính"}]'::JSONB, 'SIDE_DISH', 10, 'EASY', 210),

-- Món 50: Nước chanh sả gừng đường (Thức uống thanh lọc)
(1, 'Nước thanh lọc chanh sả gừng', 'Thức uống tốt cho sức khỏe mỗi sáng', 
'[{"id": 43, "name": "Chanh", "qty": 1, "unit": "quả"}, {"id": 31, "name": "Sả tươi", "qty": 2, "unit": "củ"}, {"id": 20, "name": "Gừng", "qty": 1, "unit": "củ"}, {"id": 22, "name": "Đường", "qty": 30, "unit": "g"}]'::JSONB,
'[{"step": 1, "content": "Đun sôi sả và gừng với 500ml nước trong 10 phút"}, {"step": 2, "content": "Để nguội bớt rồi pha đường và vắt chanh"}, {"step": 3, "content": "Dùng nóng hoặc thêm đá đều ngon"}]'::JSONB, 'DRINK', 15, 'EASY', 120),
-- Món 51: Cá kho gừng
(1, 'Cá kho gừng', 'Món cá kho mang nhiều dinh dưỡng cho ngày mới', 
'[{"id": 20, "name": "Gừng", "qty": 3, "unit": "g"}, {"id": 81, "name": "Cá", "qty": 1, "unit": "con"}, {"id": 23, "name": "Nước mắm", "qty": 30, "unit": "ml"}]'::JSONB,
'[{"step": 1, "content": "Làm sạch cá qua nước"}, {"step": 2, "content": "Sơ chế bằng dao mổ"}, {"step": 3, "content": "Rửa sạch lại với nước" }, {"step": 4, "content": "Cho cá vào đun kèm với mắm và gừng"}, {"step": 5, "content": "Đun lửa nhỏ 20 phút"}]'::JSONB, 'MAIN_DISH', 40, 'EASY', 350);


select * from recipe;
select * from ingredient;
--test
UPDATE recipe SET status = 'PENDING' WHERE recipe_id IN (49, 50);
--TESST

-- Tạo mapping trực tiếp từ ingredients_json để ID luôn khớp dữ liệu công thức.
INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
SELECT r.recipe_id, (item->>'id')::INT
FROM recipe r
CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

-- Kiểm tra nhanh mapping: mọi ingredient_id đều phải tồn tại.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        LEFT JOIN ingredient i ON i.ingredient_id = (item->>'id')::INT
        WHERE i.ingredient_id IS NULL
    ) THEN
        RAISE EXCEPTION 'ingredients_json đang tham chiếu ingredient_id không tồn tại';
    END IF;
END $$;

select * from recipe_ingredient_map;
-- 10. MEAL SET
INSERT INTO meal_set (name, target_calories, meal_type, user_id, goal_type) values
('Thực đơn 1', 1500, 'DAILY', 2, 'LOSE_WEIGHT'), ('Thực đơn 2', 2500, 'DAILY', 4, 'GAIN_WEIGHT'),
('Thực đơn 3', 1800, 'DAILY', 1, 'MAINTAIN'), ('Thực đơn 4', 700, 'LUNCH', 3, 'MAINTAIN'),
('Thực đơn 5', 500, 'BREAKFAST', 5, 'MAINTAIN'), ('Thực đơn 6', 1600, 'DAILY', 7, 'MAINTAIN'),
('Thực đơn 7', 1400, 'DAILY', 6, 'LOSE_WEIGHT'), ('Thực đơn 8', 400, 'DINNER', 8, 'LOSE_WEIGHT'),
('Thực đơn 9', 3000, 'DAILY', 9, 'GAIN_WEIGHT'), ('Thực đơn 10', 1200, 'DAILY', 11, 'LOSE_WEIGHT'),
('Thực đơn 11', 2000, 'DAILY', 10, 'MAINTAIN'), ('Thực đơn 12', 1500, 'DAILY', 12, 'LOSE_WEIGHT'),
('Thực đơn 13', 2200, 'DAILY', 14, 'GAIN_WEIGHT'), ('Thực đơn 14', 300, 'SNACK', 15, 'MAINTAIN'),
('Thực đơn 15', 2800, 'DAILY', 18, 'GAIN_WEIGHT'), ('Thực đơn 16', 1400, 'DAILY', 16, 'LOSE_WEIGHT'),
('Thực đơn 17', 1900, 'DAILY', 20, 'MAINTAIN'), ('Thực đơn 18', 1800, 'DAILY', 21, 'MAINTAIN'),
('Thực đơn 19', 1700, 'DAILY', 22, 'MAINTAIN'), ('Thực đơn 20', 2500, 'DINNER', 23, 'MAINTAIN'),
('Thực đơn 21', 2000, 'LUNCH', 24, 'MAINTAIN'), ('Thực đơn 22', 1800, 'DAILY', 1, 'MAINTAIN'),
('Thực đơn 23', 1450, 'DAILY', 2, 'LOSE_WEIGHT'), ('Thực đơn 24', 2600, 'DAILY', 4, 'GAIN_WEIGHT'),
('Thực đơn 25', 1500, 'DAILY', 3, 'MAINTAIN'), ('Thực đơn 26', 600, 'BREAKFAST', 14, 'GAIN_WEIGHT'),
('Thực đơn 27', 500, 'DINNER', 16, 'LOSE_WEIGHT'), ('Thực đơn 28', 1700, 'DAILY', 19, 'MAINTAIN'),
('Thực đơn 29', 2100, 'DAILY', 25, 'GAIN_WEIGHT'), ('Thực đơn 30', 2200, 'DAILY', 30, 'MAINTAIN'), 
('Thực đơn 31', 350, 'BREAKFAST', 2, 'LOSE_WEIGHT'),('Thực đơn 32', 600, 'DINNER', 3, 'MAINTAIN');

select * from meal_set;

-- 11. MEAL SET RECIPE:
INSERT INTO meal_set_recipe (meal_set_id, recipe_id) VALUES
-- Nhóm Thực đơn 1 - 5: Tập trung ức gà & healthy
(1, 1), (1, 11), (1, 14),   -- Ức gà, Salad gà cà rốt, Canh trứng cà chua
(2, 20), (2, 21), (2, 29),  -- Gà áp chảo, Gà sốt mắm tôm, Gà rang gừng
(3, 31), (3, 38), (3, 45),  -- Gà kho sả ớt, Gà hầm cà rốt, Canh gà cà chua
(4, 1), (4, 7), (4, 8),      -- Ức gà luộc, Salad cà rốt, Nước chanh gừng
(5, 20), (5, 42), (5, 50),  -- Gà chanh gừng, Trứng hấp đậu phụ, Nước thanh lọc

-- Nhóm Thực đơn 6 - 10: Chuyên đề Thịt bò
(6, 2), (6, 12), (6, 28),   -- Bò xào hành tây, Bò xào cà chua, Salad hành tây
(7, 3), (7, 6), (7, 34),    -- Bò xào gừng, Bò hầm cà rốt, Canh bò hầm sả
(8, 16), (8, 23), (8, 40),  -- Bún xào bò, Bún bò Nam Bộ, Bò xào sả ớt
(9, 27), (9, 43), (9, 48),  -- Bò kho mắm tôm, Bò xào ngũ vị, Bò hầm tiêu đen
(10, 2), (10, 14), (10, 49),-- Bò xào hành tây, Canh trứng, Trứng xào tổng hợp

-- Nhóm Thực đơn 11 - 15: Chuyên đề Cá hồi & Sang trọng
(11, 4), (11, 5), (11, 15), -- Cá hồi áp chảo, Cá sốt chanh, Cá sốt gừng
(12, 18), (12, 22), (12, 25),-- Canh cá gừng, Cá hồi kho tộ, Canh chua cá hồi
(13, 32), (13, 37), (13, 41),-- Cá hồi tiêu đen, Salad cá tái chanh, Bún cá hồi
(14, 46), (14, 5), (14, 18), -- Bún cá hồi áp chảo, Cá áp chảo, Canh cá hồi
(15, 22), (15, 28), (15, 8), -- Cá hồi kho, Salad hành tây, Nước chanh gừng

-- Nhóm Thực đơn 16 - 20: Chuyên đề Đậu phụ (Ăn chay nhẹ nhàng)
(16, 9), (16, 13), (16, 24), -- Đậu rán, Đậu sốt cà chua, Đậu tẩm hành
(17, 19), (17, 26), (17, 35),-- Đậu hầm cà rốt, Trứng đúc đậu, Đậu xào sả ớt
(18, 47), (18, 42), (18, 13),-- Đậu sốt mắm tôm, Trứng hấp đậu, Đậu phụ sốt cà
(19, 9), (19, 7), (19, 14),  -- Đậu rán, Salad cà rốt, Canh trứng
(20, 35), (20, 47), (20, 19),-- Đậu xào sả ớt, Đậu sốt mắm, Đậu hầm cà rốt

-- Nhóm Thực đơn 21 - 25: Chuyên đề Bún & Món cuốn
(21, 10), (21, 30), (21, 39),-- Bún đậu mắm tôm, Bún đậu đầy đủ, Bún trộn mỡ hành
(22, 16), (22, 23), (22, 33),-- Bún bò hành tây, Bún bò trộn, Bún bò mắm tôm
(23, 41), (23, 46), (23, 40),-- Bún cá hồi sả, Bún cá hồi healthy, Bò xào sả ớt
(24, 10), (24, 33), (24, 36),-- Bún đậu, Bún bò mắm tôm, Trứng chiên sả
(25, 39), (25, 24), (25, 14),-- Bún trộn mỡ hành, Đậu tẩm hành, Canh trứng

-- Nhóm Thực đơn 26 - 32: Mix tổng hợp
(26, 29), (26, 17), (26, 14),-- Gà rang gừng, Trứng cuộn hành, Canh trứng
(27, 43), (27, 44), (27, 18),-- Bò ngũ vị, Nộm cà rốt mắm tôm, Canh cá hồi
(28, 11), (28, 26), (28, 34),-- Salad gà cà rốt, Trứng đúc đậu, Canh bò hầm
(29, 32), (29, 35), (29, 25),-- Cá hồi tiêu đen, Đậu xào sả, Canh chua cá hồi
(30, 48), (30, 49), (30, 50),-- Bò sốt tiêu, Trứng xào tổng hợp, Nước thanh lọc
(31, 21), (31, 36), (31, 45),-- Gà sốt mắm tôm, Trứng chiên sả, Canh gà
(32, 27), (32, 28), (32, 39);-- Bò kho mắm tôm, Salad hành tây, Bún trộn



select * from meal_set_recipe;
-- 12. RATING
INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
(1, 2, 5, 'Món này rất ngon, nêm nếm vừa miệng và dễ làm.'),
(2, 1, 4, 'Hương vị ổn, phù hợp cho bữa tối nhẹ.'),
(3, 5, 5, 'Cá mềm, thơm, gia đình mình rất thích.'),
(4, 7, 4, 'Thanh mát, dễ ăn, hợp khi cần món ít dầu mỡ.'),
(5, 3, 3, 'Món tạm ổn, cần đậm vị hơn một chút.'),
(6, 10, 4, 'Phần nước chấm ngon, món ăn khá tròn vị.'),
(7, 8, 5, 'Dễ làm, nguyên liệu đơn giản và tốt cho sức khỏe.'),
(8, 2, 5, 'Thịt mềm, xào vừa chín tới, rất đưa cơm.'),
(9, 4, 2, 'Vị chưa hợp khẩu vị của mình.'),
(10, 6, 5, 'Món hầm ngon, thịt mềm và thơm.'),
(11, 9, 4, 'Giòn bên ngoài, mềm bên trong, khá ngon.'),
(12, 5, 5, 'Món này dễ làm và trình bày đẹp mắt.'),
(13, 1, 4, 'Đơn giản, nhanh gọn, phù hợp ngày bận rộn.'),
(14, 3, 5, 'Mùi gừng thơm, vị đậm đà, rất hợp cơm nóng.'),
(15, 4, 3, 'Khá ổn nhưng hơi nhạt so với khẩu vị.'),
(16, 10, 5, 'Đầy đủ thành phần, ăn no và ngon miệng.'),
(17, 8, 4, 'Món nước thanh, dễ uống và dễ tiêu.'),
(18, 2, 5, 'Cách làm rõ ràng, thành phẩm rất ổn.'),
(19, 5, 5, 'Cá thơm, không bị khô, vị rất hài hòa.'),
(20, 6, 4, 'Món hầm đậm vị, ăn kèm cơm rất hợp.'),
(21, 7, 5, 'Món salad tươi, vị chua nhẹ rất dễ ăn.'),
(22, 1, 5, 'Món cơ bản nhưng ngon, phù hợp chế độ ăn lành mạnh.'),
(23, 9, 4, 'Đậu rán vàng đều, ăn nóng rất ngon.'),
(24, 3, 5, 'Món xào thơm, vị cân bằng và bắt cơm.'),
(25, 10, 5, 'Bún đậu chuẩn vị, ăn rất cuốn.'),
(26, 4, 4, 'Trứng mềm, béo vừa phải, dễ chế biến.'),
(27, 6, 5, 'Thịt bò hầm mềm, nước dùng ngon.'),
(28, 8, 4, 'Món uống đơn giản, hợp khi trời lạnh.'),
(29, 2, 5, 'Thịt bò xào ngon, hành tây giữ được độ giòn.'),
(30, 5, 4, 'Món cá áp chảo khá ổn, dễ làm tại nhà.');


-- 13. FAVORITE RECIPE
INSERT INTO favorite_recipe (user_id, recipe_id) VALUES
(1, 1), (1, 2), (2, 3), (2, 4), (3, 5), (3, 6), (4, 7), (4, 8), (5, 9), (5, 10),
(6, 1), (6, 2), (7, 2), (7, 3), (8, 1), (8, 3), (9, 3), (9, 9), (10, 1), (10, 2);

-- 14. PAYMENT
INSERT INTO payment (user_id, plan_id, amount, internal_reference, transaction_code, status, paid_at) VALUES        
(1, 1, 20000, 'REF_T1', 'T1', 'SUCCESS', NOW()), (2, 2, 59000, 'REF_T2', 'T2', 'SUCCESS', NOW()),
(3, 3, 599000, 'REF_T3', 'T3', 'SUCCESS', NOW()), (4, 1, 20000, 'REF_T4', 'T4', 'SUCCESS', NOW()),
(5, 2, 59000, 'REF_T5', 'T5', 'SUCCESS', NOW()), (6, 1, 20000, 'REF_T6', 'T6', 'SUCCESS', NOW()),
(7, 3, 599000, 'REF_T7', 'T7', 'SUCCESS', NOW()), (8, 2, 59000, 'REF_T8', 'T8', 'SUCCESS', NOW()),
(9, 1, 20000, 'REF_T9', 'T9', 'SUCCESS', NOW()), (10, 2, 59000, 'REF_T10', 'T10', 'SUCCESS', NOW()),
(11, 1, 20000, 'REF_T11', 'T11', 'SUCCESS', NOW()), (12, 1, 20000, 'REF_T12', 'T12', 'SUCCESS', NOW()),
(13, 1, 20000, 'REF_T13', 'T13', 'SUCCESS', NOW()), (14, 2, 59000, 'REF_T14', 'T14', 'SUCCESS', NOW()),
(15, 3, 599000, 'REF_T15', 'T15', 'SUCCESS', NOW()), (16, 1, 20000, 'REF_T16', 'T16', 'SUCCESS', NOW()),
(17, 2, 59000, 'REF_T17', 'T17', 'SUCCESS', NOW()), (18, 1, 20000, 'REF_T18', 'T18', 'SUCCESS', NOW()),
(19, 2, 59000, 'REF_T19', 'T19', 'SUCCESS', NOW()), (20, 1, 20000, 'REF_T20', 'T20', 'SUCCESS', NOW()),
(21, 3, 599000, 'REF_T21', 'T21', 'SUCCESS', NOW()), (22, 1, 20000, 'REF_T22', 'T22', 'SUCCESS', NOW()),
(23, 2, 59000, 'REF_T23', 'T23', 'SUCCESS', NOW()), (24, 1, 20000, 'REF_T24', 'T24', 'SUCCESS', NOW()),
(25, 2, 59000, 'REF_T25', 'T25', 'SUCCESS', NOW()), (26, 1, 20000, 'REF_T26', 'T26', 'SUCCESS', NOW()),
(27, 3, 599000, 'REF_T27', 'T27', 'SUCCESS', NOW()), (28, 1, 20000, 'REF_T28', 'T28', 'SUCCESS', NOW()),
(29, 2, 59000, 'REF_T29', 'T29', 'SUCCESS', NOW()), (30, 1, 20000, 'REF_T30', 'T30', 'SUCCESS', NOW());

-- 15. PREMIUM HISTORY
INSERT INTO user_premium_history (user_id, plan_id, payment_id, start_date, end_date)
SELECT 
    p.user_id, 
    p.plan_id, 
    p.payment_id, 
    p.paid_at, 
    p.paid_at + (pl.duration_days || ' days')::interval 
FROM payment p
JOIN premium_plan pl ON p.plan_id = pl.plan_id
WHERE p.status = 'SUCCESS';

SELECT p.payment_id,
      u.email,
         p.amount,
         p.status, -- Đây chính là trạng thái bạn cần xem (PENDING hoặc SUCCESS)
         p.internal_reference as ma_chuyen_khoan,
         p.paid_at as ngay_thanh_toan
     FROM payment p
     JOIN app_user u ON p.user_id = u.user_id
   ORDER BY p.create_at DESC;

-- =======================================================
-- 16. MỞ RỘNG DỮ LIỆU: NGUYÊN LIỆU, MÓN ĂN, ẢNH & MÂM CƠM
-- (Đồng bộ 100% với backend-api/prisma/seed_expand_data.js)
-- =======================================================

-- 16.1 Bổ sung 38 nguyên liệu mới
INSERT INTO ingredient (name, type, is_common, status, keywords)
SELECT v.name, v.type, v.is_common, 'ACTIVE', v.keywords
FROM (VALUES
    ('Thịt heo xay', 'MEAT', true, 'thịt heo xay, thịt băm, thịt lợn xay'),
    ('Sườn non heo', 'MEAT', true, 'sườn non, sườn heo, sườn lợn'),
    ('Thịt vịt', 'MEAT', false, 'thịt vịt, vịt'),
    ('Cá lóc', 'MEAT', true, 'cá lóc, cá quả'),
    ('Cá basa', 'MEAT', true, 'cá basa, phi lê cá basa'),
    ('Nghêu', 'MEAT', true, 'nghêu, ngao'),
    ('Chả lụa', 'MEAT', true, 'chả lụa, giò lụa'),
    ('Trứng cút', 'OTHER', true, 'trứng cút'),
    ('Đậu hũ non', 'OTHER', true, 'đậu hũ non, đậu phụ non'),
    ('Phở tươi', 'STARCH', true, 'bánh phở, phở tươi'),
    ('Miến dong', 'STARCH', true, 'miến, miến dong'),
    ('Hủ tiếu', 'STARCH', true, 'hủ tiếu'),
    ('Bánh tráng', 'STARCH', true, 'bánh tráng, vỏ nem'),
    ('Khoai môn', 'STARCH', true, 'khoai môn'),
    ('Rau ngót', 'VEGETABLE', true, 'rau ngót, bồ ngót'),
    ('Rau cải ngọt', 'VEGETABLE', true, 'cải ngọt, rau cải ngọt'),
    ('Cải thảo', 'VEGETABLE', true, 'cải thảo'),
    ('Bầu', 'VEGETABLE', true, 'quả bầu, bầu'),
    ('Mướp hương', 'VEGETABLE', true, 'mướp, mướp hương'),
    ('Đậu cô ve', 'VEGETABLE', true, 'đậu cô ve, đậu que'),
    ('Nấm hương', 'VEGETABLE', true, 'nấm hương, nấm đông cô'),
    ('Nấm rơm', 'VEGETABLE', true, 'nấm rơm'),
    ('Dưa cải chua', 'VEGETABLE', true, 'dưa chua, dưa cải chua'),
    ('Ngò rí', 'VEGETABLE', true, 'ngò rí, rau mùi'),
    ('Hành tím', 'SPICE', true, 'hành tím, hành khô'),
    ('Nghệ tươi', 'SPICE', true, 'nghệ, nghệ tươi'),
    ('Nước tương', 'SPICE', true, 'nước tương, xì dầu'),
    ('Giấm gạo', 'SPICE', true, 'giấm, giấm gạo'),
    ('Sa tế', 'SPICE', true, 'sa tế'),
    ('Mật ong', 'SPICE', true, 'mật ong'),
    ('Nước cốt dừa', 'OTHER', true, 'nước cốt dừa, cốt dừa'),
    ('Bột năng', 'STARCH', true, 'bột năng'),
    ('Bột quế', 'SPICE', false, 'bột quế, quế'),
    ('Hạt sen', 'OTHER', true, 'hạt sen'),
    ('Đậu đỏ', 'STARCH', true, 'đậu đỏ'),
    ('Chanh dây', 'FRUIT', true, 'chanh dây, chanh leo'),
    ('Thanh long', 'FRUIT', true, 'thanh long'),
    ('Trà xanh', 'OTHER', true, 'trà xanh, matcha, lá trà')
) AS v(name, type, is_common, keywords)
WHERE NOT EXISTS (
    SELECT 1 FROM ingredient i WHERE LOWER(i.name) = LOWER(v.name)
);

-- 16.2 Cập nhật ảnh mặc định phù hợp cho các món ăn cũ chưa có image_url
UPDATE recipe
SET image_url = CASE
    WHEN LOWER(title) LIKE '%phở%' OR LOWER(title) LIKE '%bún bò%' OR LOWER(title) LIKE '%bún cá%' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleSoup.jpg'
    WHEN LOWER(title) LIKE '%bún%' OR LOWER(title) LIKE '%miến%' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleBowl.jpg'
    WHEN LOWER(title) LIKE '%canh%' OR dish_type = 'SOUP' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950725/app-goi-y/recipes/seed_soup.jpg'
    WHEN LOWER(title) LIKE '%cá hồi%' OR LOWER(title) LIKE '%cá %' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_salmon.jpg'
    WHEN LOWER(title) LIKE '%gà%' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_chicken.jpg'
    WHEN LOWER(title) LIKE '%bò%' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950727/app-goi-y/recipes/seed_grilledMeat.jpg'
    WHEN LOWER(title) LIKE '%trứng%' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950731/app-goi-y/recipes/seed_egg.jpg'
    WHEN LOWER(title) LIKE '%salad%' OR LOWER(title) LIKE '%nộm%' OR LOWER(title) LIKE '%gỏi%' OR dish_type = 'APPETIZER' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950729/app-goi-y/recipes/seed_salad.jpg'
    WHEN LOWER(title) LIKE '%đậu%' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950730/app-goi-y/recipes/seed_veggieBowl.jpg'
    WHEN LOWER(title) LIKE '%nước%' OR LOWER(title) LIKE '%trà%' OR dish_type = 'DRINK' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950737/app-goi-y/recipes/seed_drink.jpg'
    WHEN dish_type = 'DESSERT' THEN 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_yogurtDessert.jpg'
    ELSE 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950733/app-goi-y/recipes/seed_feast.jpg'
END
WHERE image_url IS NULL OR TRIM(image_url) = '';

-- 16.3 Bổ sung 30 món ăn mới (bao gồm 12 món chính, 10 canh/phụ/đồ uống, 8 tráng miệng)
DO $$
DECLARE
    v_recipe_id INT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Phở bò tái chín thanh ngọt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            1,
            'Phở bò tái chín thanh ngọt',
            'Nước dùng xương bò ninh thơm gừng nướng, thịt bò thái mỏng chín tái mềm ngọt cùng bánh phở tươi.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Phở tươi', 300::numeric, 'g'), ('Thịt bò nạc', 200::numeric, 'g'), ('Hành tây', 1::numeric, 'củ'), ('Gừng', 1::numeric, 'củ'), ('Hành lá', 2::numeric, 'nhánh'), ('Ngò rí', 10::numeric, 'g'), ('Nước mắm', 20::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Nướng thơm hành tây và gừng đập dập rồi cho vào nồi nước đun sôi 25 phút lấy vị ngọt thanh."},{"step":2,"content":"Nêm nước mắm và chút muối vừa khẩu vị làm nước dùng phở."},{"step":3,"content":"Chần bánh phở tươi qua nước sôi, xếp ra tô cùng thịt bò thái lát mỏng."},{"step":4,"content":"Chan ngập nước dùng đang sôi sùng sục, rắc hành lá và ngò rí lên trên."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleSoup.jpg',
            480,
            45,
            'MEDIUM',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (1, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (3, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (1, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Sườn non ram mặn ngọt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            2,
            'Sườn non ram mặn ngọt',
            'Sườn non heo thấm sốt nước mắm mật ong sánh óng, đậm đà cực kỳ hao cơm cho bữa tối gia đình.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Sườn non heo', 450::numeric, 'g'), ('Tỏi', 3::numeric, 'tép'), ('Hành tím', 2::numeric, 'củ'), ('Nước mắm', 30::numeric, 'ml'), ('Mật ong', 15::numeric, 'ml'), ('Tiêu', 3::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Sườn non chặt miếng vừa ăn, chần sơ nước sôi 2 phút rồi rửa sạch."},{"step":2,"content":"Ướp sườn với hành tím, tỏi băm, nước mắm, mật ong và tiêu trong 15 phút."},{"step":3,"content":"Áp chảo sườn vàng xém hai mặt rồi đổ phần nước ướp cùng ít nước lọc vào rim lửa vừa."},{"step":4,"content":"Đảo đều đến khi nước sốt keo sánh bao phủ miếng sườn là hoàn tất."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950727/app-goi-y/recipes/seed_grilledMeat.jpg',
            520,
            30,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (2, v_recipe_id, 4, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (4, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (2, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Thịt kho tàu trứng cút')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            3,
            'Thịt kho tàu trứng cút',
            'Ba chỉ heo mềm tan béo ngậy quyện trứng cút bùi bùi trong nước màu mật ong thơm nức.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Thịt heo ba chỉ', 400::numeric, 'g'), ('Trứng cút', 10::numeric, 'quả'), ('Hành tím', 2::numeric, 'củ'), ('Nước mắm', 35::numeric, 'ml'), ('Đường', 15::numeric, 'g'), ('Tiêu', 3::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Luộc chín trứng cút, bóc vỏ. Thịt ba chỉ cắt khối vuông 3cm, ướp hành tím, nước mắm, tiêu."},{"step":2,"content":"Thắng đường với chút dầu ăn tạo màu cánh gián đẹp mắt, cho thịt vào đảo săn."},{"step":3,"content":"Đổ nước ngập mặt thịt, kho lửa nhỏ 30 phút rồi thả trứng cút vào kho thêm 15 phút."},{"step":4,"content":"Nêm lại vừa miệng, múc ra đĩa dùng kèm cơm trắng hoặc dưa cải chua."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950732/app-goi-y/recipes/seed_ricePlate.jpg',
            560,
            50,
            'MEDIUM',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (3, v_recipe_id, 4, 'Hương vị hài hòa, cả nhà mình rất thích món này.'),
            (5, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (3, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Cá lóc kho tiêu tỏi ớt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            4,
            'Cá lóc kho tiêu tỏi ớt',
            'Thịt cá lóc chắc ngọt kho keo cùng tiêu sọ, nước mắm và hành tím thơm cay ấm bụng.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Cá lóc', 400::numeric, 'g'), ('Nước mắm', 30::numeric, 'ml'), ('Tiêu', 8::numeric, 'g'), ('Hành tím', 2::numeric, 'củ'), ('Ớt', 1::numeric, 'quả'), ('Hành lá', 2::numeric, 'nhánh')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Làm sạch cá lóc, cắt khúc dày 2cm, ướp nước mắm, tiêu, hành tím băm trong 15 phút."},{"step":2,"content":"Xếp cá vào nồi, thêm 100ml nước sôi và ớt đập dập, đun sôi rồi hạ lửa nhỏ."},{"step":3,"content":"Kho liu riu 20 phút đến khi nước sánh sệt, rắc hành lá và tiêu xay trước khi tắt bếp."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_salmon.jpg',
            340,
            30,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (4, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.'),
            (6, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (4, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Tôm sú rim mặn ngọt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            5,
            'Tôm sú rim mặn ngọt',
            'Tôm sú đỏ au giòn sần sật, vỏ bóng mượt thấm vị tỏi phi và nước mắm đậm đà.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Tôm sú', 350::numeric, 'g'), ('Tỏi', 3::numeric, 'tép'), ('Nước mắm', 20::numeric, 'ml'), ('Đường', 10::numeric, 'g'), ('Dầu ăn', 10::numeric, 'ml'), ('Hành lá', 2::numeric, 'nhánh')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Cắt râu tôm, rút chỉ lưng, rửa sạch để ráo."},{"step":2,"content":"Phi thơm tỏi băm với dầu ăn, cho tôm vào đảo nhanh trên lửa vừa."},{"step":3,"content":"Thêm nước mắm và đường, đảo liên tục 5-7 phút đến khi tôm săn bóng, rắc hành lá."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950734/app-goi-y/recipes/seed_seafood.jpg',
            290,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (5, v_recipe_id, 4, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (7, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (5, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Gà xào nấm hương cải ngọt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            6,
            'Gà xào nấm hương cải ngọt',
            'Ức gà mềm ngọt xào cùng nấm hương thơm lừng và rau cải ngọt giòn xanh ít dầu mỡ.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Thịt gà ức', 300::numeric, 'g'), ('Nấm hương', 100::numeric, 'g'), ('Rau cải ngọt', 200::numeric, 'g'), ('Dầu hào', 15::numeric, 'ml'), ('Tỏi', 2::numeric, 'tép'), ('Dầu ăn', 10::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Thái lát ức gà ướp chút dầu hào. Nấm hương rửa sạch cắt đôi, cải ngọt cắt khúc."},{"step":2,"content":"Phi thơm tỏi, xào gà săn chín tới rồi trút ra đĩa."},{"step":3,"content":"Xào nấm hương và cải ngọt 2 phút trên lửa lớn, đổ gà vào đảo chung rồi nêm lại cho vừa."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_chicken.jpg',
            310,
            18,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (6, v_recipe_id, 4, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (8, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (6, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Mực xào cần tây cà rốt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            7,
            'Mực xào cần tây cà rốt',
            'Mực tươi giòn sần sật hòa quyện hương thơm đặc trưng của cần tây, hành tây và tiêu.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Mực', 300::numeric, 'g'), ('Cần tây', 100::numeric, 'g'), ('Cà rốt', 1::numeric, 'củ'), ('Hành tây', 0.5::numeric, 'củ'), ('Tỏi', 2::numeric, 'tép'), ('Dầu hào', 15::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Mực làm sạch, khứa vảy rồng, chần nhanh qua nước sôi có vài lát gừng rồi vớt ra."},{"step":2,"content":"Cần tây cắt khúc, cà rốt thái lát mỏng, hành tây bổ múi cau."},{"step":3,"content":"Phi thơm tỏi, xào cà rốt và hành tây 2 phút, thêm mực, cần tây và dầu hào đảo lửa lớn 2 phút."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950734/app-goi-y/recipes/seed_seafood.jpg',
            270,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (7, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.'),
            (9, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (7, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Miến xào tôm mực hải sản')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            8,
            'Miến xào tôm mực hải sản',
            'Sợi miến dong dai tơi không bết dính, xào cùng tôm mực ngọt thịt và rau cải thảo.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Miến dong', 150::numeric, 'g'), ('Tôm', 150::numeric, 'g'), ('Mực', 150::numeric, 'g'), ('Cải thảo', 120::numeric, 'g'), ('Cà rốt', 0.5::numeric, 'củ'), ('Nước tương', 20::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Ngâm miến dong nước ấm 10 phút cho mềm, cắt ngắn vừa ăn rồi trộn chút dầu ăn cho tơi."},{"step":2,"content":"Xào chín tôm, mực với tỏi băm và nước tương rồi cho ra đĩa."},{"step":3,"content":"Xào cải thảo và cà rốt sợi, trút miến và hải sản vào đảo đều lửa vừa 3 phút."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleBowl.jpg',
            430,
            20,
            'MEDIUM',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (8, v_recipe_id, 4, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.'),
            (10, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (8, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Cơm chiên trứng chả lụa đậu cô ve')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            9,
            'Cơm chiên trứng chả lụa đậu cô ve',
            'Cơm chiên hạt tơi vàng óng ánh quyện trứng gà, chả lụa thái hạt lựu và đậu cô ve giòn ngọt.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Gạo tẻ', 200::numeric, 'g'), ('Trứng gà', 2::numeric, 'quả'), ('Chả lụa', 100::numeric, 'g'), ('Đậu cô ve', 80::numeric, 'g'), ('Cà rốt', 0.5::numeric, 'củ'), ('Nước tương', 15::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Trộn cơm nguội với 1 lòng đỏ trứng để hạt cơm tơi vàng."},{"step":2,"content":"Thái hạt lựu chả lụa, đậu cô ve và cà rốt rồi xào nhanh với tỏi."},{"step":3,"content":"Đổ cơm vào đảo săn trên lửa lớn, thêm trứng còn lại và nước tương đảo thơm."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950732/app-goi-y/recipes/seed_ricePlate.jpg',
            490,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (9, v_recipe_id, 4, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (1, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (9, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Thịt viên sốt cà chua nấm rơm')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            10,
            'Thịt viên sốt cà chua nấm rơm',
            'Viên thịt heo băm mềm thơm quyện trong nước sốt cà chua sánh mịn ăn kèm cơm nóng hoặc bánh mì.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Thịt heo xay', 300::numeric, 'g'), ('Cà chua', 3::numeric, 'quả'), ('Nấm rơm', 100::numeric, 'g'), ('Hành tím', 2::numeric, 'củ'), ('Nước mắm', 15::numeric, 'ml'), ('Hành lá', 2::numeric, 'nhánh')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Trộn thịt heo xay với hành tím băm, nước mắm, tiêu rồi vo viên tròn vừa ăn."},{"step":2,"content":"Áp chảo sơ các viên thịt cho săn mặt ngoài."},{"step":3,"content":"Xào nhuyễn cà chua thành sốt sệt, thả thịt viên và nấm rơm vào om nhỏ lửa 12 phút, rắc hành lá."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950728/app-goi-y/recipes/seed_savoryMeat.jpg',
            410,
            25,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (10, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (2, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (10, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Ức gà nướng mật ong chanh sả')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            1,
            'Ức gà nướng mật ong chanh sả',
            'Ức gà áp chảo/nướng giữ trọn độ mọng nước bên trong, lớp ngoài vàng óng thơm mật ong và chanh sả.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Thịt gà ức', 350::numeric, 'g'), ('Mật ong', 20::numeric, 'ml'), ('Sả tươi', 2::numeric, 'củ'), ('Chanh', 0.5::numeric, 'quả'), ('Tỏi', 2::numeric, 'tép'), ('Nước mắm', 15::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Khứa nhẹ bề mặt ức gà, ướp với mật ong, sả tỏi băm, cốt chanh và nước mắm 15 phút."},{"step":2,"content":"Nướng 180 độ C trong 18 phút hoặc áp chảo lửa nhỏ đậy nắp đến khi gà chín vàng."},{"step":3,"content":"Thái lát xéo trình bày ra đĩa kèm rau xanh."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_chicken.jpg',
            320,
            25,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (1, v_recipe_id, 4, 'Hương vị hài hòa, cả nhà mình rất thích món này.'),
            (3, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (1, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Cá basa áp chảo sốt nghệ thì là')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            2,
            'Cá basa áp chảo sốt nghệ thì là',
            'Phi lê cá basa béo mềm thơm nồng mùi nghệ tươi và thì là truyền thống cực hợp ăn cùng bún tươi.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Cá basa', 350::numeric, 'g'), ('Nghệ tươi', 15::numeric, 'g'), ('Thì là', 20::numeric, 'g'), ('Hành lá', 2::numeric, 'nhánh'), ('Nước mắm', 15::numeric, 'ml'), ('Dầu ăn', 10::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Cắt cá basa miếng vuông, ướp nghệ tươi giã nhỏ và nước mắm trong 15 phút."},{"step":2,"content":"Áp chảo cá vàng đều các mặt trong 6-8 phút."},{"step":3,"content":"Cho hành lá cắt khúc và thì là vào đảo nhanh 30 giây rồi bắc ra."}]'::JSONB,
            'MAIN_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_salmon.jpg',
            350,
            20,
            'MEDIUM',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (2, v_recipe_id, 4, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.'),
            (4, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (2, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Canh chua nghêu cà chua thơm ngọt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            3,
            'Canh chua nghêu cà chua thơm ngọt',
            'Nước canh nghêu thanh mát tự nhiên, vị chua nhẹ từ cà chua và chanh giúp giải nhiệt ngày nóng.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Nghêu', 400::numeric, 'g'), ('Cà chua', 2::numeric, 'quả'), ('Dứa', 100::numeric, 'g'), ('Hành lá', 2::numeric, 'nhánh'), ('Gừng', 0.5::numeric, 'củ'), ('Muối', 4::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Ngâm nghêu nước muối ớt cho nhả sạch cát rồi rửa sạch."},{"step":2,"content":"Xào thơm cà chua và dứa thái lát, thêm 700ml nước đun sôi."},{"step":3,"content":"Thả nghêu và gừng sợi vào đun sôi đến khi nghêu mở miệng, nêm muối và rắc hành lá."}]'::JSONB,
            'SOUP',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950725/app-goi-y/recipes/seed_soup.jpg',
            140,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (3, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (5, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (3, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Canh rau ngót thịt heo băm')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            4,
            'Canh rau ngót thịt heo băm',
            'Món canh dân dã thanh mát, giàu chất xơ và ngọt nước từ thịt heo băm tươi.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Rau ngót', 200::numeric, 'g'), ('Thịt heo xay', 120::numeric, 'g'), ('Hành tím', 1::numeric, 'củ'), ('Nước mắm', 10::numeric, 'ml'), ('Muối', 3::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Tuốt lá rau ngót, rửa sạch rồi vò nhẹ để nấu canh mềm ngọt."},{"step":2,"content":"Phi thơm hành tím, xào săn thịt heo xay với chút nước mắm."},{"step":3,"content":"Thêm 700ml nước đun sôi, thả rau ngót vào nấu sôi lại 3 phút rồi nêm vừa miệng."}]'::JSONB,
            'SOUP',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950725/app-goi-y/recipes/seed_soup.jpg',
            165,
            12,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (4, v_recipe_id, 4, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (6, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (4, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Canh bầu nấu tôm tươi')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            5,
            'Canh bầu nấu tôm tươi',
            'Bầu xanh mềm ngọt kết hợp tôm băm tạo nên bát canh thanh dịu cực hợp mâm cơm trưa.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Bầu', 300::numeric, 'g'), ('Tôm', 150::numeric, 'g'), ('Hành lá', 2::numeric, 'nhánh'), ('Hành tím', 1::numeric, 'củ'), ('Muối', 4::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Gọt vỏ bầu, thái miếng hoặc băm sợi. Tôm bóc vỏ băm nhỏ với chút muối."},{"step":2,"content":"Phi thơm hành tím, xào săn tôm rồi thêm nước đun sôi."},{"step":3,"content":"Thả bầu vào nấu 3 phút đến khi vừa trong, rắc hành lá và tiêu."}]'::JSONB,
            'SOUP',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950725/app-goi-y/recipes/seed_soup.jpg',
            135,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (5, v_recipe_id, 4, 'Hương vị hài hòa, cả nhà mình rất thích món này.'),
            (7, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (5, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Canh bí đỏ đậu phộng thịt băm')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            6,
            'Canh bí đỏ đậu phộng thịt băm',
            'Bí đỏ bở bùi, lạc bùi béo cùng thịt băm bổ dưỡng tốt cho trí não và tiêu hóa.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Bí ngô', 300::numeric, 'g'), ('Lạc', 50::numeric, 'g'), ('Thịt heo xay', 100::numeric, 'g'), ('Hành lá', 2::numeric, 'nhánh'), ('Muối', 4::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Giã dập lạc sống, bí ngô gọt vỏ cắt miếng vừa ăn."},{"step":2,"content":"Đun sôi nước với thịt băm và lạc 10 phút cho lạc mềm."},{"step":3,"content":"Cho bí ngô vào nấu thêm 8 phút, nêm muối vừa ăn và rắc hành lá."}]'::JSONB,
            'SOUP',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950725/app-goi-y/recipes/seed_soup.jpg',
            210,
            20,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (6, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.'),
            (8, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (6, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Rau muống xào tỏi giòn xanh')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            7,
            'Rau muống xào tỏi giòn xanh',
            'Cọng rau muống xanh mướt giữ độ giòn sần sật, dậy mùi tỏi phi thơm nức.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Rau muống', 300::numeric, 'g'), ('Tỏi', 4::numeric, 'tép'), ('Dầu ăn', 10::numeric, 'ml'), ('Dầu hào', 10::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Nhặt rau muống khúc vừa ăn, chần nhanh qua nước sôi có chút muối rồi ngâm nước lạnh."},{"step":2,"content":"Phi thơm 2/3 lượng tỏi đập dập, cho rau vào xào lửa lớn 1 phút cùng dầu hào."},{"step":3,"content":"Cho phần tỏi còn lại vào đảo đều cho dậy mùi rồi tắt bếp."}]'::JSONB,
            'SIDE_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950730/app-goi-y/recipes/seed_greenVeggie.jpg',
            110,
            10,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (7, v_recipe_id, 4, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (9, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (7, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Cải thìa xào nấm đông cô dầu hào')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            8,
            'Cải thìa xào nấm đông cô dầu hào',
            'Món rau xào nhà hàng bóng đẹp, cải thìa ngọt giòn quyện sốt dầu hào và nấm hương.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Cải thìa', 250::numeric, 'g'), ('Nấm hương', 80::numeric, 'g'), ('Dầu hào', 15::numeric, 'ml'), ('Tỏi', 2::numeric, 'tép'), ('Bột năng', 5::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Chẻ đôi cải thìa, chần nước sôi 1 phút rồi xếp ra đĩa."},{"step":2,"content":"Phi thơm tỏi, xào nấm hương với dầu hào và chút nước bột năng pha loãng."},{"step":3,"content":"Rưới sốt nấm óng mượt lên đĩa cải thìa và dùng nóng."}]'::JSONB,
            'SIDE_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950730/app-goi-y/recipes/seed_veggieBowl.jpg',
            130,
            12,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (8, v_recipe_id, 4, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (10, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (8, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Đậu hũ non hấp trứng thịt băm')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            9,
            'Đậu hũ non hấp trứng thịt băm',
            'Đậu hũ non mịn như tào phớ hòa cùng trứng gà và thịt băm hấp chín rất dễ tiêu.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Đậu hũ non', 200::numeric, 'g'), ('Trứng gà', 2::numeric, 'quả'), ('Thịt heo xay', 80::numeric, 'g'), ('Nước tương', 15::numeric, 'ml'), ('Hành lá', 2::numeric, 'nhánh')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Cắt khoanh đậu hũ non xếp vào đĩa sâu lòng."},{"step":2,"content":"Đánh tan trứng gà với chút nước lọc và xào sơ thịt băm rồi rải lên mặt đậu."},{"step":3,"content":"Hấp cách thủy 12 phút, rưới nước tương và rắc hành lá trước khi thưởng thức."}]'::JSONB,
            'SIDE_DISH',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950731/app-goi-y/recipes/seed_egg.jpg',
            230,
            18,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (9, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.'),
            (1, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (9, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Gỏi xoài xanh tôm khô giòn ngọt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            10,
            'Gỏi xoài xanh tôm khô giòn ngọt',
            'Xoài bào sợi chua giòn kết hợp tôm, lạc rang và nước mắm chua ngọt kích thích vị giác.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Xoài', 1::numeric, 'quả'), ('Tôm', 100::numeric, 'g'), ('Lạc', 30::numeric, 'g'), ('Nước mắm', 20::numeric, 'ml'), ('Đường', 15::numeric, 'g'), ('Ớt', 1::numeric, 'quả')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Gọt vỏ xoài, bào sợi dài. Luộc chín tôm và giã dập lạc rang."},{"step":2,"content":"Pha nước mắm đường tỏi ớt chua ngọt vừa vị."},{"step":3,"content":"Trộn đều xoài, tôm với nước sốt, rắc lạc rang lên trên."}]'::JSONB,
            'APPETIZER',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950729/app-goi-y/recipes/seed_salad.jpg',
            180,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (10, v_recipe_id, 4, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.'),
            (2, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (10, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Salad ức gà bơ dầu giấm healthy')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            1,
            'Salad ức gà bơ dầu giấm healthy',
            'Bữa phụ hoặc bữa tối ít tinh bột giàu chất béo tốt từ quả bơ và protein từ ức gà.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Thịt gà ức', 150::numeric, 'g'), ('Bơ', 0.5::numeric, 'quả'), ('Xà lách', 120::numeric, 'g'), ('Cà chua', 1::numeric, 'quả'), ('Giấm gạo', 15::numeric, 'ml'), ('Mật ong', 10::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Áp chảo chín ức gà rồi thái lát mỏng vừa ăn."},{"step":2,"content":"Rửa sạch xà lách, cắt miếng bơ và cà chua."},{"step":3,"content":"Pha giấm gạo, mật ong và chút muối tiêu rồi rưới đều lên salad."}]'::JSONB,
            'APPETIZER',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950729/app-goi-y/recipes/seed_salad.jpg',
            290,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (1, v_recipe_id, 4, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (3, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (1, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Trà chanh sả mật ong giải nhiệt')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            2,
            'Trà chanh sả mật ong giải nhiệt',
            'Thức uống thanh lọc cơ thể với hương sả tươi, chanh thanh mát và vị ngọt dịu từ mật ong.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Trà xanh', 10::numeric, 'g'), ('Sả tươi', 2::numeric, 'củ'), ('Chanh', 1::numeric, 'quả'), ('Mật ong', 20::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Đập dập sả đun sôi với 400ml nước trong 5 phút rồi hãm trà xanh 3 phút, lọc bã."},{"step":2,"content":"Để nước trà ấm rồi khuấy đều cùng mật ong và nước cốt chanh."},{"step":3,"content":"Thêm đá viên và vài lát chanh tươi để thưởng thức mát lạnh."}]'::JSONB,
            'DRINK',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950737/app-goi-y/recipes/seed_drink.jpg',
            95,
            10,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (2, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (4, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (2, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Sữa chua trái cây hạt chia')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            3,
            'Sữa chua trái cây hạt chia',
            'Sữa chua mát lạnh kết hợp dâu tây, chuối, táo và hạt chia giàu chất xơ tốt cho vóc dáng.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Sữa chua', 150::numeric, 'g'), ('Dâu tây', 80::numeric, 'g'), ('Chuối', 1::numeric, 'quả'), ('Hạt chia', 10::numeric, 'g'), ('Mật ong', 10::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Rửa sạch dâu tây cắt đôi, chuối thái lát tròn vừa ăn."},{"step":2,"content":"Múc sữa chua ra bát, rắc hạt chia lên trên cho nở nhẹ 3 phút."},{"step":3,"content":"Xếp hoa quả lên mặt và rưới một chút mật ong."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_yogurtDessert.jpg',
            185,
            5,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (3, v_recipe_id, 4, 'Hương vị hài hòa, cả nhà mình rất thích món này.'),
            (5, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (3, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Bánh chuối yến mạch áp chảo')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            4,
            'Bánh chuối yến mạch áp chảo',
            'Bánh chuối thơm mềm không cần lò nướng, làm từ yến mạch nguyên chất phù hợp ăn sáng hoặc tráng miệng.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Chuối', 2::numeric, 'quả'), ('Yến mạch', 80::numeric, 'g'), ('Trứng gà', 1::numeric, 'quả'), ('Mật ong', 15::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Nghiền nhuyễn chuối chín rồi trộn đều cùng trứng gà và yến mạch để 5 phút cho nở."},{"step":2,"content":"Làm nóng chảo chống dính lửa nhỏ, múc từng muôi bột vào áp chảo 2 phút mỗi mặt."},{"step":3,"content":"Xếp bánh ra đĩa, rưới mật ong và trang trí vài lát chuối tươi."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_pancakeDessert.jpg',
            240,
            15,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (4, v_recipe_id, 4, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.'),
            (6, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (4, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Chè đậu xanh hạt sen thanh mát')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            5,
            'Chè đậu xanh hạt sen thanh mát',
            'Đậu xanh bùi thơm cùng hạt sen ninh mềm trong nước đường phèn thanh dịu giải nhiệt mùa hè.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Đậu xanh', 150::numeric, 'g'), ('Hạt sen', 80::numeric, 'g'), ('Đường', 45::numeric, 'g'), ('Nước cốt dừa', 30::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Ngâm đậu xanh và hạt sen 1 giờ cho nhanh mềm rồi rửa sạch."},{"step":2,"content":"Ninh hạt sen trước 15 phút rồi cho đậu xanh vào nấu mềm nhừ."},{"step":3,"content":"Thêm đường khuấy tan, chan chút nước cốt dừa khi ăn nóng hoặc lạnh."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950736/app-goi-y/recipes/seed_sweetDessert.jpg',
            220,
            35,
            'MEDIUM',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (5, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (7, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (5, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Chè ngô nước cốt dừa dẻo thơm')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            6,
            'Chè ngô nước cốt dừa dẻo thơm',
            'Hạt ngô ngọt giòn hòa quyện nước cốt dừa béo ngậy và bột năng sánh dẻo.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Ngô', 2::numeric, 'bắp'), ('Nước cốt dừa', 80::numeric, 'ml'), ('Bột năng', 25::numeric, 'g'), ('Đường', 40::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Tách hạt ngô ngọt, đun sôi cùi ngô lấy nước ngọt thanh rồi vớt bỏ cùi."},{"step":2,"content":"Cho hạt ngô vào nấu chín mềm, thêm đường và nước bột năng khuấy sánh."},{"step":3,"content":"Múc chè ra chén, rưới nước cốt dừa béo thơm lên mặt."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950736/app-goi-y/recipes/seed_sweetDessert.jpg',
            250,
            25,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (6, v_recipe_id, 4, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (8, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (6, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Sinh tố bơ xoài sữa chua')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            7,
            'Sinh tố bơ xoài sữa chua',
            'Sinh tố sánh mịn tự nhiên từ bơ béo ngậy, xoài chín ngọt và sữa chua mát dịu.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Bơ', 1::numeric, 'quả'), ('Xoài', 0.5::numeric, 'quả'), ('Sữa chua', 100::numeric, 'g'), ('Sữa đặc', 15::numeric, 'ml')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Tách thịt bơ và xoài chín cắt nhỏ."},{"step":2,"content":"Cho tất cả nguyên liệu cùng ít đá bào vào máy xay nhuyễn mịn."},{"step":3,"content":"Rót ra ly thưởng thức ngay."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950737/app-goi-y/recipes/seed_drink.jpg',
            230,
            7,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (7, v_recipe_id, 4, 'Hương vị hài hòa, cả nhà mình rất thích món này.'),
            (9, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (7, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Táo áp chảo mật ong bột quế')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            8,
            'Táo áp chảo mật ong bột quế',
            'Những lát táo ấm mềm thơm nức mùi quế và mật ong, món tráng miệng nhẹ nhàng kiểu Âu.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Táo', 2::numeric, 'quả'), ('Mật ong', 20::numeric, 'ml'), ('Bột quế', 3::numeric, 'g'), ('Chanh', 0.5::numeric, 'quả')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Táo rửa sạch bỏ lõi, cắt múi cau dày đều, vắt ít nước chanh để không thâm."},{"step":2,"content":"Áp chảo táo lửa vừa với mật ong và bột quế trong 6-7 phút đến khi táo mềm bóng."},{"step":3,"content":"Bày ra đĩa, có thể ăn kèm một muỗng sữa chua."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_pancakeDessert.jpg',
            160,
            12,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (8, v_recipe_id, 5, 'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.'),
            (10, v_recipe_id, 5, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (8, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Thanh long sữa chua hạt điều giòn')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            9,
            'Thanh long sữa chua hạt điều giòn',
            'Tráng miệng tươi mát nhiều vitamin C kết hợp độ bùi giòn của hạt điều rang.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Thanh long', 1::numeric, 'quả'), ('Sữa chua', 120::numeric, 'g'), ('Hạt điều', 20::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Cắt thanh long thành khối vuông nhỏ, để ngăn mát 15 phút nếu thích lạnh."},{"step":2,"content":"Cho thanh long vào bát, rưới sữa chua và rắc hạt điều giã dập lên trên."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_yogurtDessert.jpg',
            175,
            5,
            'EASY',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (9, v_recipe_id, 4, 'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.'),
            (1, v_recipe_id, 5, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (9, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM recipe WHERE LOWER(title) = LOWER('Chè đậu đỏ nước cốt dừa')) THEN
        INSERT INTO recipe (author_id, title, description, ingredients_json, steps_json, dish_type, image_url, total_calories, cooking_time, difficulty, status)
        SELECT
            10,
            'Chè đậu đỏ nước cốt dừa',
            'Hạt đậu đỏ ninh mềm bở ngọt bùi quyện nước cốt dừa thơm béo chuẩn vị.',
            (
                SELECT jsonb_agg(jsonb_build_object('id', i.ingredient_id, 'name', i.name, 'qty', v.qty, 'unit', v.unit))
                FROM (VALUES ('Đậu đỏ', 180::numeric, 'g'), ('Nước cốt dừa', 80::numeric, 'ml'), ('Đường', 50::numeric, 'g'), ('Muối', 2::numeric, 'g')) AS v(ing_name, qty, unit)
                JOIN LATERAL (
                    SELECT ingredient_id, name FROM ingredient
                    WHERE LOWER(name) = LOWER(v.ing_name)
                    ORDER BY ingredient_id ASC LIMIT 1
                ) i ON TRUE
            ),
            '[{"step":1,"content":"Ngâm đậu đỏ qua đêm hoặc 3 giờ, sau đó ninh lửa nhỏ 35 phút đến khi hạt bở mềm."},{"step":2,"content":"Thêm đường vào rim nhẹ 10 phút cho hạt đậu ngấm ngọt."},{"step":3,"content":"Múc ra ly và chan nước cốt dừa nấu cùng chút muối lên trên."}]'::JSONB,
            'DESSERT',
            'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950736/app-goi-y/recipes/seed_sweetDessert.jpg',
            270,
            45,
            'MEDIUM',
            'APPROVED'
        RETURNING recipe_id INTO v_recipe_id;

        INSERT INTO recipe_ingredient_map (recipe_id, ingredient_id)
        SELECT v_recipe_id, (item->>'id')::INT
        FROM recipe r
        CROSS JOIN LATERAL jsonb_array_elements(r.ingredients_json) AS item
        WHERE r.recipe_id = v_recipe_id
        ON CONFLICT (recipe_id, ingredient_id) DO NOTHING;

        INSERT INTO rating (user_id, recipe_id, score, comment) VALUES
            (10, v_recipe_id, 4, 'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!'),
            (2, v_recipe_id, 5, 'Hương vị hài hòa, cả nhà mình rất thích món này.');
        INSERT INTO favorite_recipe (user_id, recipe_id) VALUES (10, v_recipe_id) ON CONFLICT DO NOTHING;
    END IF;

END $$;

-- 16.4 Bổ sung 16 tổ hợp mâm cơm theo mục tiêu (LOSE_WEIGHT, MAINTAIN, GAIN_WEIGHT)
DO $$
DECLARE
    v_meal_set_id INT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm cơm gia đình truyền thống')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm cơm gia đình truyền thống', 920, 'DINNER', 1, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950733/app-goi-y/recipes/seed_feast.jpg', 'MAINTAIN')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('sườn non ram mặn ngọt', 'canh rau ngót thịt heo băm', 'rau muống xào tỏi giòn xanh', 'sữa chua trái cây hạt chia') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (1, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm cơm Eat Clean giảm cân nhẹ bụng')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm cơm Eat Clean giảm cân nhẹ bụng', 590, 'LUNCH', 2, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950729/app-goi-y/recipes/seed_salad.jpg', 'LOSE_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('ức gà nướng mật ong chanh sả', 'salad ức gà bơ dầu giấm healthy', 'thanh long sữa chua hạt điều giòn') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (2, v_meal_set_id) ON CONFLICT DO NOTHING;
        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (1, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm tăng cơ giàu Protein sau tập')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm tăng cơ giàu Protein sau tập', 1050, 'DINNER', 3, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_chicken.jpg', 'GAIN_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('gà xào nấm hương cải ngọt', 'thịt viên sốt cà chua nấm rơm', 'canh bí đỏ đậu phộng thịt băm', 'bánh chuối yến mạch áp chảo') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (3, v_meal_set_id) ON CONFLICT DO NOTHING;
        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (1, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Bữa sáng năng lượng 15 phút')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Bữa sáng năng lượng 15 phút', 650, 'BREAKFAST', 4, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleSoup.jpg', 'MAINTAIN')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('phở bò tái chín thanh ngọt', 'sữa chua trái cây hạt chia') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (4, v_meal_set_id) ON CONFLICT DO NOTHING;
        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (1, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Bữa sáng Healthy thanh lọc')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Bữa sáng Healthy thanh lọc', 420, 'BREAKFAST', 5, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_pancakeDessert.jpg', 'LOSE_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('bánh chuối yến mạch áp chảo', 'trà chanh sả mật ong giải nhiệt', 'táo áp chảo mật ong bột quế') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (5, v_meal_set_id) ON CONFLICT DO NOTHING;
        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (1, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm cơm cá lóc miền Tây dân dã')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm cơm cá lóc miền Tây dân dã', 700, 'LUNCH', 6, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_salmon.jpg', 'MAINTAIN')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('cá lóc kho tiêu tỏi ớt', 'canh bầu nấu tôm tươi', 'rau muống xào tỏi giòn xanh', 'chè đậu xanh hạt sen thanh mát') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (6, v_meal_set_id) ON CONFLICT DO NOTHING;
        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (1, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm hải sản cuối tuần tươi ngon')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm hải sản cuối tuần tươi ngon', 930, 'DINNER', 7, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950734/app-goi-y/recipes/seed_seafood.jpg', 'GAIN_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('tôm sú rim mặn ngọt', 'mực xào cần tây cà rốt', 'canh chua nghêu cà chua thơm ngọt', 'chè ngô nước cốt dừa dẻo thơm') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (7, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm cơm văn phòng nấu nhanh 20 phút')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm cơm văn phòng nấu nhanh 20 phút', 730, 'LUNCH', 8, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950732/app-goi-y/recipes/seed_ricePlate.jpg', 'MAINTAIN')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('cơm chiên trứng chả lụa đậu cô ve', 'canh rau ngót thịt heo băm', 'trà chanh sả mật ong giải nhiệt') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (8, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm thịt kho tàu chuẩn vị Tết')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm thịt kho tàu chuẩn vị Tết', 920, 'DINNER', 9, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950732/app-goi-y/recipes/seed_ricePlate.jpg', 'GAIN_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('thịt kho tàu trứng cút', 'cải thìa xào nấm đông cô dầu hào', 'canh chua nghêu cà chua thơm ngọt', 'chè đậu đỏ nước cốt dừa') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (9, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm đạm nhẹ dễ tiêu cho buổi tối')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm đạm nhẹ dễ tiêu cho buổi tối', 560, 'DINNER', 10, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950731/app-goi-y/recipes/seed_egg.jpg', 'LOSE_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('đậu hũ non hấp trứng thịt băm', 'canh bầu nấu tôm tươi', 'sinh tố bơ xoài sữa chua') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (10, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm cá hồi Omega-3 giữ dáng')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm cá hồi Omega-3 giữ dáng', 620, 'LUNCH', 1, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_salmon.jpg', 'LOSE_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('cá hồi áp chảo', 'cải thìa xào nấm đông cô dầu hào', 'thanh long sữa chua hạt điều giòn') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (1, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm miến hải sản đổi vị')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm miến hải sản đổi vị', 790, 'LUNCH', 2, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleBowl.jpg', 'MAINTAIN')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('miến xào tôm mực hải sản', 'gỏi xoài xanh tôm khô giòn ngọt', 'sữa chua trái cây hạt chia') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (2, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm cá basa nghệ thì là chuẩn Bắc')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm cá basa nghệ thì là chuẩn Bắc', 740, 'DINNER', 3, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_salmon.jpg', 'MAINTAIN')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('cá basa áp chảo sốt nghệ thì là', 'rau muống xào tỏi giòn xanh', 'canh chua nghêu cà chua thơm ngọt', 'chè ngô nước cốt dừa dẻo thơm') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (3, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm cơm sườn non đầy đủ dinh dưỡng')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm cơm sườn non đầy đủ dinh dưỡng', 950, 'LUNCH', 4, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950727/app-goi-y/recipes/seed_grilledMeat.jpg', 'GAIN_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('sườn non ram mặn ngọt', 'đậu hũ non hấp trứng thịt băm', 'canh bầu nấu tôm tươi', 'sinh tố bơ xoài sữa chua') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (4, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm nhẹ buổi trưa ít tinh bột')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm nhẹ buổi trưa ít tinh bột', 610, 'LUNCH', 5, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950729/app-goi-y/recipes/seed_salad.jpg', 'LOSE_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('salad ức gà bơ dầu giấm healthy', 'đậu hũ non hấp trứng thịt băm', 'trà chanh sả mật ong giải nhiệt') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (5, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM meal_set WHERE LOWER(name) = LOWER('Mâm tối gia đình đầm ấm cuối tuần')) THEN
        INSERT INTO meal_set (name, target_calories, meal_type, user_id, image_url, goal_type)
        VALUES ('Mâm tối gia đình đầm ấm cuối tuần', 1080, 'DINNER', 6, 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950733/app-goi-y/recipes/seed_feast.jpg', 'GAIN_WEIGHT')
        RETURNING meal_set_id INTO v_meal_set_id;

        INSERT INTO meal_set_recipe (meal_set_id, recipe_id)
        SELECT v_meal_set_id, r.recipe_id
        FROM recipe r
        WHERE LOWER(r.title) IN ('tôm sú rim mặn ngọt', 'thịt viên sốt cà chua nấm rơm', 'canh bí đỏ đậu phộng thịt băm', 'chè đậu xanh hạt sen thanh mát') AND r.status = 'APPROVED'
        ON CONFLICT (meal_set_id, recipe_id) DO NOTHING;

        INSERT INTO favorite_meal_set (user_id, meal_set_id) VALUES (6, v_meal_set_id) ON CONFLICT DO NOTHING;
    END IF;

END $$;

-- Kiểm tra khóa ngoại và số lượng dữ liệu seed trước khi hoàn tất.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM recipe_ingredient_map rim LEFT JOIN recipe r ON r.recipe_id = rim.recipe_id LEFT JOIN ingredient i ON i.ingredient_id = rim.ingredient_id WHERE r.recipe_id IS NULL OR i.ingredient_id IS NULL) THEN
        RAISE EXCEPTION 'Mapping recipe_ingredient_map không hợp lệ';
    END IF;
    IF EXISTS (SELECT 1 FROM meal_set_recipe msr LEFT JOIN meal_set ms ON ms.meal_set_id = msr.meal_set_id LEFT JOIN recipe r ON r.recipe_id = msr.recipe_id WHERE ms.meal_set_id IS NULL OR r.recipe_id IS NULL) THEN
        RAISE EXCEPTION 'Mapping meal_set_recipe không hợp lệ';
    END IF;
END $$;

-- Seed achievements
INSERT INTO achievement (name, description, criteria_type, criteria_value, title_reward) VALUES
('Người mới vào bếp', 'Đăng tải 1 công thức được duyệt', 'RECIPE_COUNT', 1, 'Tập sự đầu bếp'),
('Đầu bếp nghiệp dư', 'Đăng tải 5 công thức được duyệt', 'RECIPE_COUNT', 5, 'Đầu bếp nghiệp dư'),
('Vua đầu bếp', 'Đăng tải 20 công thức được duyệt', 'RECIPE_COUNT', 20, 'Vua đầu bếp'),
('Người đánh giá tận tâm', 'Gửi 5 đánh giá cho các công thức', 'REVIEW_COUNT', 5, 'Chuyên gia phê bình'),
('Kẻ sành ăn', 'Lưu 10 công thức vào mục yêu thích', 'FAVORITE_COUNT', 10, 'Kẻ sành ăn'),
('Chuyên gia lên thực đơn', 'Lưu 5 mâm cơm yêu thích', 'MEAL_SET_COUNT', 5, 'Kiến trúc sư món ăn');

-- Seed security metadata & sample logs
UPDATE app_user
SET failed_login_attempts = 10,
    last_failed_login_at = CURRENT_TIMESTAMP,
    locked_at = CURRENT_TIMESTAMP,
    locked_reason = 'Đăng nhập sai mật khẩu quá 10 lần liên tiếp'
WHERE email = 'cuc@gmail.com';

INSERT INTO login_history (user_id, email, ip_address, device_info, is_success, failure_reason)
SELECT user_id, email, '192.168.1.10', 'ANDROID (Pixel 7)', TRUE, NULL
FROM app_user WHERE email = 'hoa@gmail.com';

INSERT INTO login_history (user_id, email, ip_address, device_info, is_success, failure_reason)
SELECT user_id, email, '192.168.1.88', 'ANDROID (Unknown Device)', FALSE, 'Sai mật khẩu lần 10 - Tự động khóa tài khoản'
FROM app_user WHERE email = 'cuc@gmail.com';

INSERT INTO system_security_log (event_type, ip_address, device_info, path, detail)
VALUES ('SYSTEM_INIT', '127.0.0.1', 'Server', '/api/auth', 'Khởi tạo hệ thống bảo mật, rate-limit và giám sát bất thường');

COMMIT;
