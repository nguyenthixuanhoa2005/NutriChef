# Danh sách món ăn và các bước nấu (DB hiện tại)

Tổng số món đang mở (APPROVED): **79 món**.

---

## Chuẩn Form Gen & Upload Video Để Khớp Giao Diện App

Trình phát [YouTubeStepPlayer.js](file:///D:/Ki6/Lap%20trinh%20ung%20ung%20di%20dong/pro/mobile-app/src/components/YouTubeStepPlayer.js) dùng khung **16:9 ngang** và **tự động lặp lại (`Loop`)**, nên khi gen video AI hãy đặt thông số chuẩn sau:

1. **Khung hình (Aspect Ratio)**: **`16:9` ngang (Landscape)** — ví dụ `1280×720 (720p)` hoặc `1920×1080`.
   - *Tránh gen dọc `9:16`*, vì bỏ vào khung `16:9` trong thẻ bước nấu sẽ bị 2 vệt đen hai bên.
2. **Thời lượng**: **`5 – 12 giây` / bước**.
   - Tập trung đúng **1 thao tác chính** của bước đó (phi tỏi, đảo thịt, chan nước dùng, rắc hành...), vì app tự lặp vòng liên tục và có nút tua `±10s`.
3. **Góc quay & Ánh sáng (đồng bộ giao diện NutriChef)**:
   - Góc **Top-down (nhìn thẳng từ trên xuống 90°)** hoặc **góc 45°** cận cảnh chảo/nồi/thớt.
   - Nền bếp sáng sủa, ánh sáng ấm tự nhiên (hợp tông kem `#fff7ed` & cam `#f97316` của app).
   - **Không chèn chữ, phụ đề hay watermark** vào video vì bên trên/dưới video trên app đã có text hướng dẫn và thanh nút bấm.
4. **Âm thanh**: Không cần giọng đọc (chỉ tiếng xèo xèo/sôi nhẹ hoặc không tiếng), để không đè lên nhạc nền thư giãn trong Chế độ nấu.
5. **Cài đặt khi Upload lên YouTube Studio**:
   - Định dạng `.mp4`, chế độ **Không công khai (Unlisted)** hoặc **Công khai (Public)**.
   - Giữ bật **Cho phép nhúng (Allow embedding)**, chọn **Không phải nội dung dành cho trẻ em**.
   - Gợi ý đặt tên video để dễ tìm link: `NutriChef - #<ID> <Tên món> - Bước <số>`.

### Mẫu Prompt tiếng Anh copy nhanh vào Kling / Hailuo / Veo / Pika
> *"16:9 landscape, close-up 45-degree angle cooking video, [MÔ TẢ THAO TÁC BƯỚC NẤU], warm natural bright kitchen lighting, clean minimal countertop, realistic food photography, smooth slow motion, no text, no watermark, 8 seconds"*

---

## #1 — Ức gà (MAIN_DISH, 40 phút)
- **Bước 1**: Làm sạch ức gà với nước
- **Bước 2**: Cho lên nồi đun 20
- **Bước 3**: Cho mắm vào
- **Bước 4**: Đợi 20 phút rồi cho ra đĩa

## #2 — Thịt bò xào hành tây (MAIN_DISH, 25 phút)
- **Bước 1**: Sơ chế hành tây, thịt bò
- **Bước 2**: Xào hành tây gần chín
- **Bước 3**: Cho thịt bò vào đảo kèm mắm
- **Bước 4**: Xào khoảng 8 phút rồi cho ra đĩa

## #3 — Thịt bò xào gừng (MAIN_DISH, 20 phút)
- **Bước 1**: Lạo vỏ gừng
- **Bước 2**: Cho gừng vào xào qua trước
- **Bước 3**: Cho thịt bò vào đảo kèm mắm
- **Bước 4**: Xào khoảng 8 phút rồi cho ra đĩa

## #4 — Trứng chiên hành (SIDE_DISH, 10 phút)
- **Bước 1**: Đánh trứng kèm hành lá và muối
- **Bước 2**: Cho dầu ăn vào chờ tầm 2 phút
- **Bước 3**: Cho trứng vào chảo
- **Bước 4**: Chờ 2 phút rồi lật trứng
- **Bước 5**: Chờ thêm 2 phút rồi cho ra đĩa

## #5 — Cá hồi áp chảo (MAIN_DISH, 15 phút)
- **Bước 1**: Cho dầu ăn vào đợi khoảng 1 phút
- **Bước 2**: Cho cá vào áp chảo
- **Bước 3**: Chờ khoảng 2 phút rồi lật lại
- **Bước 4**: Chờ 2 phút cho chín rồi mang ra đĩa và vắt chanh

## #6 — Bò hầm cà rốt (MAIN_DISH, 90 phút)
- **Bước 1**: Ướp bò với muối tầm 30 đến 40 phút
- **Bước 2**: Hầm với cà rốt tầm 2 đến 3 tiếng cho nhừ

## #7 — Salad cà rốt chanh (SIDE_DISH, 10 phút)
- **Bước 1**: Lạo sạch cà rốt và rửa sạch
- **Bước 2**: Bào sợi cà rốt
- **Bước 3**: Trộn nước cốt chanh

## #8 — Nước chanh gừng (DRINK, 5 phút)
- **Bước 1**: Giã gừng
- **Bước 2**: Pha nước chanh
- **Bước 3**: Cho gừng vào nước chanh

## #9 — Đậu rán (MAIN_DISH, 30 phút)
- **Bước 1**: Cắt đậu thành miếng vuông hoặc lát 3cm
- **Bước 2**: Cho dầu ăn vào chảo chờ tầm 1 phút
- **Bước 3**: Cho đậu vào rán và lật khi chín

## #10 — Bún đậu mắm tôm (MAIN_DISH, 15 phút)
- **Bước 1**: Cắt đậu thành miếng vuông hoặc lát 3cm
- **Bước 2**: Cho dầu ăn vào chảo chờ tầm 1 phút
- **Bước 3**: Cho đậu vào rán và lật khi chín
- **Bước 4**: Bày ra đĩa kèm mắm tôm và bún

## #11 — Salad gà cà rốt (SIDE_DISH, 25 phút)
- **Bước 1**: Luộc chín ức gà và xé nhỏ
- **Bước 2**: Cà rốt bào sợi mỏng
- **Bước 3**: Trộn đều gà, cà rốt với nước cốt chanh và chút muối

## #12 — Bò xào hành tây cà chua (MAIN_DISH, 20 phút)
- **Bước 1**: Thái mỏng thịt bò, bổ múi cau hành tây và cà chua
- **Bước 2**: Xào thịt bò nhanh tay với lửa lớn rồi để riêng
- **Bước 3**: Xào hành tây và cà chua chín tới
- **Bước 4**: Cho thịt bò vào đảo lại, nêm mắm và tắt bếp

## #13 — Đậu phụ sốt cà chua (MAIN_DISH, 20 phút)
- **Bước 1**: Rán vàng đậu phụ
- **Bước 2**: Đun cà chua với chút nước thành sốt sệt
- **Bước 3**: Cho đậu vào om cùng sốt trong 5 phút
- **Bước 4**: Rắc hành lá lên trên

## #14 — Canh trứng cà chua (SOUP, 10 phút)
- **Bước 1**: Xào cà chua mềm rồi thêm 500ml nước đun sôi
- **Bước 2**: Đánh tan trứng, đổ từ từ vào nồi nước đang sôi
- **Bước 3**: Nêm muối và hành lá rồi tắt bếp ngay

## #15 — Cá hồi áp chảo sốt gừng (MAIN_DISH, 15 phút)
- **Bước 1**: Gừng thái sợi nhỏ
- **Bước 2**: Áp chảo cá hồi mỗi mặt 2 phút
- **Bước 3**: Phi thơm gừng với mắm rồi rưới lên cá

## #16 — Bún xào thịt bò (MAIN_DISH, 15 phút)
- **Bước 1**: Xào thịt bò với hành tây cho chín tới
- **Bước 2**: Cho bún vào chảo đảo nhẹ cùng gia vị
- **Bước 3**: Trình bày ra đĩa và dùng nóng

## #17 — Trứng cuộn hành lá (SIDE_DISH, 10 phút)
- **Bước 1**: Đánh tan trứng với hành lá và muối
- **Bước 2**: Đổ một lớp mỏng trứng vào chảo, cuộn dần lại
- **Bước 3**: Thái miếng vừa ăn

## #18 — Canh cá hồi gừng (SOUP, 20 phút)
- **Bước 1**: Cá hồi cắt miếng vuông nhỏ
- **Bước 2**: Đun sôi nước với gừng và cà chua
- **Bước 3**: Cho cá vào đun thêm 3 phút, rắc hành lá

## #19 — Đậu phụ hầm cà rốt (MAIN_DISH, 25 phút)
- **Bước 1**: Cắt miếng đậu phụ và cà rốt
- **Bước 2**: Cho vào nồi cùng chút nước và muối
- **Bước 3**: Hầm nhỏ lửa 15 phút cho cà rốt mềm

## #20 — Gà áp chảo chanh gừng (MAIN_DISH, 20 phút)
- **Bước 1**: Ướp gà với gừng băm và cốt chanh
- **Bước 2**: Áp chảo gà với lửa vừa cho đến khi vàng đều 2 mặt

## #21 — Ức gà sốt mắm tôm gừng (MAIN_DISH, 25 phút)
- **Bước 1**: Thái gà miếng vuông, gừng băm nhỏ
- **Bước 2**: Pha hỗn hợp mắm tôm, đường, gừng và chút nước
- **Bước 3**: Xào gà săn lại rồi đổ hỗn hợp sốt vào om
- **Bước 4**: Đun đến khi sốt sệt lại bao quanh miếng gà

## #22 — Cá hồi kho tộ (MAIN_DISH, 30 phút)
- **Bước 1**: Ướp cá với mắm, tiêu, gừng thái sợi
- **Bước 2**: Cho cá vào nồi đất, thêm ít nước
- **Bước 3**: Kho lửa nhỏ cho đến khi nước cạn còn 1/3
- **Bước 4**: Rắc hành lá và tiêu lên trên

## #23 — Bún bò xào hành tây (MAIN_DISH, 20 phút)
- **Bước 1**: Thái mỏng thịt bò, xào nhanh với hành tây
- **Bước 2**: Pha nước mắm chua ngọt với chanh và đường
- **Bước 3**: Cho bún vào tô, xếp bò lên trên
- **Bước 4**: Rưới nước mắm và trộn đều

## #24 — Đậu phụ tẩm hành (SIDE_DISH, 15 phút)
- **Bước 1**: Thái hành lá thật nhỏ, cho vào bát mắm pha loãng
- **Bước 2**: Rán vàng đậu phụ
- **Bước 3**: Gắp đậu vừa rán xong nhúng ngay vào bát mắm hành
- **Bước 4**: Xếp ra đĩa

## #25 — Canh chua cá hồi (SOUP, 25 phút)
- **Bước 1**: Nấu sôi nước, cho cà rốt và cà chua vào trước
- **Bước 2**: Cho cá hồi vào đun sôi lại tầm 3 phút
- **Bước 3**: Tắt bếp rồi mới vắt nước cốt chanh để không bị đắng
- **Bước 4**: Nêm mắm vừa ăn

## #26 — Trứng đúc đậu phụ (MAIN_DISH, 15 phút)
- **Bước 1**: Dằm nát đậu phụ, trộn đều với trứng và hành lá
- **Bước 2**: Nêm muối và tiêu
- **Bước 3**: Cho vào chảo chiên vàng đều hai mặt
- **Bước 4**: Cắt thành miếng tam giác đẹp mắt

## #27 — Bò kho mắm tôm gừng (MAIN_DISH, 60 phút)
- **Bước 1**: Thái bò miếng dày, ướp gừng và mắm tôm
- **Bước 2**: Xào săn bò rồi thêm nước ngập mặt thịt
- **Bước 3**: Hầm đến khi thịt mềm và nước sốt sánh lại
- **Bước 4**: Ăn kèm với bún tươi rất ngon

## #28 — Salad hành tây cà chua (APPETIZER, 10 phút)
- **Bước 1**: Hành tây thái mỏng ngâm nước đá cho bớt hăng
- **Bước 2**: Cà chua thái lát
- **Bước 3**: Trộn hỗn hợp nước cốt chanh, đường
- **Bước 4**: Đổ vào rau củ trộn đều

## #29 — Gà rang gừng (MAIN_DISH, 20 phút)
- **Bước 1**: Ức gà thái miếng vừa ăn, gừng thái sợi
- **Bước 2**: Phi thơm gừng với dầu ăn
- **Bước 3**: Cho gà vào xào săn, nêm mắm đậm vị
- **Bước 4**: Rang đến khi cháy cạnh thơm lừng

## #30 — Bún đậu mắm tôm đầy đủ (MAIN_DISH, 15 phút)
- **Bước 1**: Rán đậu phụ vàng giòn
- **Bước 2**: Pha mắm tôm với đường và nước cốt chanh, đánh bông lên
- **Bước 3**: Cắt bún và đậu ra đĩa
- **Bước 4**: Chấm kèm mắm tôm đã pha

## #31 — Ức gà kho sả ớt (MAIN_DISH, 25 phút)
- **Bước 1**: Gà thái miếng vừa ăn, sả và ớt băm nhỏ
- **Bước 2**: Phi thơm sả ớt với dầu ăn
- **Bước 3**: Cho gà vào xào săn, nêm mắm và chút đường
- **Bước 4**: Kho lửa nhỏ đến khi gà thấm vị và khô lại

## #32 — Cá hồi sốt tiêu đen (MAIN_DISH, 15 phút)
- **Bước 1**: Áp chảo cá hồi chín tới rồi để riêng
- **Bước 2**: Giã dập tiêu, phi thơm với dầu ăn và mắm
- **Bước 3**: Rưới hỗn hợp sốt tiêu lên miếng cá
- **Bước 4**: Ăn kèm hành tây xào nếu thích

## #33 — Bún bò chấm mắm tôm (MAIN_DISH, 20 phút)
- **Bước 1**: Thịt bò luộc chín thái lát mỏng
- **Bước 2**: Pha mắm tôm với chanh, đường và ớt băm
- **Bước 3**: Xếp bún và bò ra đĩa
- **Bước 4**: Chấm bò và bún với mắm tôm

## #34 — Canh bò hầm sả gừng (SOUP, 50 phút)
- **Bước 1**: Sả đập dập, gừng thái lát, bò thái miếng vuông
- **Bước 2**: Đun sôi nước, cho sả và gừng vào trước
- **Bước 3**: Cho bò vào hầm lửa nhỏ 40 phút
- **Bước 4**: Nêm muối vừa ăn

## #35 — Đậu phụ xào sả ớt (SIDE_DISH, 20 phút)
- **Bước 1**: Đậu phụ thái miếng nhỏ, rán vàng
- **Bước 2**: Băm nhỏ sả ớt và phi thơm
- **Bước 3**: Cho đậu đã rán vào đảo cùng sả ớt và mắm
- **Bước 4**: Đảo đến khi đậu thấm gia vị

## #36 — Trứng chiên sả ớt (SIDE_DISH, 10 phút)
- **Bước 1**: Sả băm thật nhuyễn, hành lá thái nhỏ
- **Bước 2**: Đánh tan trứng với sả, hành và muối
- **Bước 3**: Chiên vàng đều hai mặt trên chảo dầu nóng

## #37 — Salad cá hồi tái chanh (APPETIZER, 15 phút)
- **Bước 1**: Cá hồi thái lát mỏng
- **Bước 2**: Sả thái lát mỏng như tờ giấy, ớt băm nhỏ
- **Bước 3**: Trộn cá với nước cốt chanh để 5 phút cho tái
- **Bước 4**: Thêm sả, ớt và chút đường vào trộn đều

## #38 — Gà hầm cà rốt tiêu (SOUP, 35 phút)
- **Bước 1**: Gà thái miếng, cà rốt cắt khoanh
- **Bước 2**: Cho gà và cà rốt vào nồi hầm với nước
- **Bước 3**: Nêm muối và thật nhiều tiêu
- **Bước 4**: Hầm đến khi cà rốt mềm nhừ

## #39 — Bún trộn mắm hành (MAIN_DISH, 5 phút)
- **Bước 1**: Làm mỡ hành bằng cách đổ dầu sôi vào hành lá thái nhỏ
- **Bước 2**: Pha mắm với đường và ớt
- **Bước 3**: Cho bún vào bát, rưới mỡ hành và nước mắm
- **Bước 4**: Trộn đều và thưởng thức

## #40 — Bò xào sả ớt (MAIN_DISH, 15 phút)
- **Bước 1**: Thái mỏng thịt bò, băm nhỏ sả ớt
- **Bước 2**: Phi thơm sả ớt, cho bò vào xào lửa lớn
- **Bước 3**: Nêm mắm vừa ăn ngay khi bò còn tái
- **Bước 4**: Tắt bếp khi bò vừa chín tới

## #41 — Bún cá hồi sả ớt (MAIN_DISH, 25 phút)
- **Bước 1**: Cá hồi thái miếng vừa ăn, áp chảo sơ với sả băm
- **Bước 2**: Nấu nước dùng với sả đập dập và ớt
- **Bước 3**: Cho bún ra bát, xếp cá lên và chan nước dùng
- **Bước 4**: Nêm thêm mắm cho vừa miệng

## #42 — Trứng hấp đậu phụ cà chua (SIDE_DISH, 20 phút)
- **Bước 1**: Đậu phụ dằm nhuyễn, cà chua thái hạt lựu
- **Bước 2**: Đánh tan trứng với đậu, cà chua và muối
- **Bước 3**: Cho hỗn hợp vào bát, đem hấp cách thủy 15 phút

## #43 — Bò xào ngũ vị (MAIN_DISH, 15 phút)
- **Bước 1**: Thịt bò thái mỏng ướp với gừng, sả băm và tiêu
- **Bước 2**: Đun nóng dầu ăn, xào bò với lửa thật lớn
- **Bước 3**: Đảo nhanh tay trong 3-5 phút rồi tắt bếp

## #44 — Nộm cà rốt mắm tôm (APPETIZER, 15 phút)
- **Bước 1**: Cà rốt bào sợi, bóp muối rồi rửa sạch, để ráo
- **Bước 2**: Pha sốt trộn: mắm tôm, cốt chanh, đường và ớt
- **Bước 3**: Trộn sốt vào cà rốt và để thấm 10 phút

## #45 — Canh gà cà chua (SOUP, 15 phút)
- **Bước 1**: Gà thái miếng nhỏ, cà chua bổ múi cau
- **Bước 2**: Xào cà chua với dầu ăn, thêm nước vào đun sôi
- **Bước 3**: Cho gà vào nấu chín, nêm muối vừa ăn
- **Bước 4**: Rắc hành lá rồi tắt bếp

## #46 — Bún trộn cá hồi healthy (MAIN_DISH, 20 phút)
- **Bước 1**: Cá hồi áp chảo chín vàng hai mặt, xé nhỏ
- **Bước 2**: Pha nước mắm chanh đường
- **Bước 3**: Cho bún vào bát, xếp cá lên và rưới nước mắm

## #47 — Đậu phụ sốt mắm tôm sả (MAIN_DISH, 15 phút)
- **Bước 1**: Đậu phụ rán vàng các mặt
- **Bước 2**: Phi thơm sả ớt, cho mắm tôm vào đun sôi nhẹ
- **Bước 3**: Cho đậu đã rán vào đảo đều cho thấm sốt

## #48 — Bò sốt tiêu cà rốt (MAIN_DISH, 60 phút)
- **Bước 1**: Bò cắt miếng vuông, ướp với nhiều tiêu và đường
- **Bước 2**: Xào săn bò rồi hầm cùng cà rốt trong nồi áp suất hoặc 1 tiếng bếp thường
- **Bước 3**: Nêm mắm muối vừa ăn khi bò đã mềm

## #51 — Cá kho gừng (MAIN_DISH, 40 phút)
- **Bước 1**: Làm sạch cá qua nước
- **Bước 2**: Sơ chế bằng dao mổ
- **Bước 3**: Rửa sạch lại với nước
- **Bước 4**: Cho cá vào đun kèm với mắm và gừng
- **Bước 5**: Đun lửa nhỏ 20 phút

## #52 — Phở bò tái chín thanh ngọt (MAIN_DISH, 45 phút)
- **Bước 1**: Nướng thơm hành tây và gừng đập dập rồi cho vào nồi nước đun sôi 25 phút lấy vị ngọt thanh.
- **Bước 2**: Nêm nước mắm và chút muối vừa khẩu vị làm nước dùng phở.
- **Bước 3**: Chần bánh phở tươi qua nước sôi, xếp ra tô cùng thịt bò thái lát mỏng.
- **Bước 4**: Chan ngập nước dùng đang sôi sùng sục, rắc hành lá và ngò rí lên trên.

## #53 — Sườn non ram mặn ngọt (MAIN_DISH, 30 phút)
- **Bước 1**: Sườn non chặt miếng vừa ăn, chần sơ nước sôi 2 phút rồi rửa sạch.
- **Bước 2**: Ướp sườn với hành tím, tỏi băm, nước mắm, mật ong và tiêu trong 15 phút.
- **Bước 3**: Áp chảo sườn vàng xém hai mặt rồi đổ phần nước ướp cùng ít nước lọc vào rim lửa vừa.
- **Bước 4**: Đảo đều đến khi nước sốt keo sánh bao phủ miếng sườn là hoàn tất.

## #54 — Thịt kho tàu trứng cút (MAIN_DISH, 50 phút)
- **Bước 1**: Luộc chín trứng cút, bóc vỏ. Thịt ba chỉ cắt khối vuông 3cm, ướp hành tím, nước mắm, tiêu.
- **Bước 2**: Thắng đường với chút dầu ăn tạo màu cánh gián đẹp mắt, cho thịt vào đảo săn.
- **Bước 3**: Đổ nước ngập mặt thịt, kho lửa nhỏ 30 phút rồi thả trứng cút vào kho thêm 15 phút.
- **Bước 4**: Nêm lại vừa miệng, múc ra đĩa dùng kèm cơm trắng hoặc dưa cải chua.

## #55 — Cá lóc kho tiêu tỏi ớt (MAIN_DISH, 30 phút)
- **Bước 1**: Làm sạch cá lóc, cắt khúc dày 2cm, ướp nước mắm, tiêu, hành tím băm trong 15 phút.
- **Bước 2**: Xếp cá vào nồi, thêm 100ml nước sôi và ớt đập dập, đun sôi rồi hạ lửa nhỏ.
- **Bước 3**: Kho liu riu 20 phút đến khi nước sánh sệt, rắc hành lá và tiêu xay trước khi tắt bếp.

## #56 — Tôm sú rim mặn ngọt (MAIN_DISH, 15 phút)
- **Bước 1**: Cắt râu tôm, rút chỉ lưng, rửa sạch để ráo.
- **Bước 2**: Phi thơm tỏi băm với dầu ăn, cho tôm vào đảo nhanh trên lửa vừa.
- **Bước 3**: Thêm nước mắm và đường, đảo liên tục 5-7 phút đến khi tôm săn bóng, rắc hành lá.

## #57 — Gà xào nấm hương cải ngọt (MAIN_DISH, 18 phút)
- **Bước 1**: Thái lát ức gà ướp chút dầu hào. Nấm hương rửa sạch cắt đôi, cải ngọt cắt khúc.
- **Bước 2**: Phi thơm tỏi, xào gà săn chín tới rồi trút ra đĩa.
- **Bước 3**: Xào nấm hương và cải ngọt 2 phút trên lửa lớn, đổ gà vào đảo chung rồi nêm lại cho vừa.

## #58 — Mực xào cần tây cà rốt (MAIN_DISH, 15 phút)
- **Bước 1**: Mực làm sạch, khứa vảy rồng, chần nhanh qua nước sôi có vài lát gừng rồi vớt ra.
- **Bước 2**: Cần tây cắt khúc, cà rốt thái lát mỏng, hành tây bổ múi cau.
- **Bước 3**: Phi thơm tỏi, xào cà rốt và hành tây 2 phút, thêm mực, cần tây và dầu hào đảo lửa lớn 2 phút.

## #59 — Miến xào tôm mực hải sản (MAIN_DISH, 20 phút)
- **Bước 1**: Ngâm miến dong nước ấm 10 phút cho mềm, cắt ngắn vừa ăn rồi trộn chút dầu ăn cho tơi.
- **Bước 2**: Xào chín tôm, mực với tỏi băm và nước tương rồi cho ra đĩa.
- **Bước 3**: Xào cải thảo và cà rốt sợi, trút miến và hải sản vào đảo đều lửa vừa 3 phút.

## #60 — Cơm chiên trứng chả lụa đậu cô ve (MAIN_DISH, 15 phút)
- **Bước 1**: Trộn cơm nguội với 1 lòng đỏ trứng để hạt cơm tơi vàng.
- **Bước 2**: Thái hạt lựu chả lụa, đậu cô ve và cà rốt rồi xào nhanh với tỏi.
- **Bước 3**: Đổ cơm vào đảo săn trên lửa lớn, thêm trứng còn lại và nước tương đảo thơm.

## #61 — Thịt viên sốt cà chua nấm rơm (MAIN_DISH, 25 phút)
- **Bước 1**: Trộn thịt heo xay với hành tím băm, nước mắm, tiêu rồi vo viên tròn vừa ăn.
- **Bước 2**: Áp chảo sơ các viên thịt cho săn mặt ngoài.
- **Bước 3**: Xào nhuyễn cà chua thành sốt sệt, thả thịt viên và nấm rơm vào om nhỏ lửa 12 phút, rắc hành lá.

## #62 — Ức gà nướng mật ong chanh sả (MAIN_DISH, 25 phút)
- **Bước 1**: Khứa nhẹ bề mặt ức gà, ướp với mật ong, sả tỏi băm, cốt chanh và nước mắm 15 phút.
- **Bước 2**: Nướng 180 độ C trong 18 phút hoặc áp chảo lửa nhỏ đậy nắp đến khi gà chín vàng.
- **Bước 3**: Thái lát xéo trình bày ra đĩa kèm rau xanh.

## #63 — Cá basa áp chảo sốt nghệ thì là (MAIN_DISH, 20 phút)
- **Bước 1**: Cắt cá basa miếng vuông, ướp nghệ tươi giã nhỏ và nước mắm trong 15 phút.
- **Bước 2**: Áp chảo cá vàng đều các mặt trong 6-8 phút.
- **Bước 3**: Cho hành lá cắt khúc và thì là vào đảo nhanh 30 giây rồi bắc ra.

## #64 — Canh chua nghêu cà chua thơm ngọt (SOUP, 15 phút)
- **Bước 1**: Ngâm nghêu nước muối ớt cho nhả sạch cát rồi rửa sạch.
- **Bước 2**: Xào thơm cà chua và dứa thái lát, thêm 700ml nước đun sôi.
- **Bước 3**: Thả nghêu và gừng sợi vào đun sôi đến khi nghêu mở miệng, nêm muối và rắc hành lá.

## #65 — Canh rau ngót thịt heo băm (SOUP, 12 phút)
- **Bước 1**: Tuốt lá rau ngót, rửa sạch rồi vò nhẹ để nấu canh mềm ngọt.
- **Bước 2**: Phi thơm hành tím, xào săn thịt heo xay với chút nước mắm.
- **Bước 3**: Thêm 700ml nước đun sôi, thả rau ngót vào nấu sôi lại 3 phút rồi nêm vừa miệng.

## #66 — Canh bầu nấu tôm tươi (SOUP, 15 phút)
- **Bước 1**: Gọt vỏ bầu, thái miếng hoặc băm sợi. Tôm bóc vỏ băm nhỏ với chút muối.
- **Bước 2**: Phi thơm hành tím, xào săn tôm rồi thêm nước đun sôi.
- **Bước 3**: Thả bầu vào nấu 3 phút đến khi vừa trong, rắc hành lá và tiêu.

## #67 — Canh bí đỏ đậu phộng thịt băm (SOUP, 20 phút)
- **Bước 1**: Giã dập lạc sống, bí ngô gọt vỏ cắt miếng vừa ăn.
- **Bước 2**: Đun sôi nước với thịt băm và lạc 10 phút cho lạc mềm.
- **Bước 3**: Cho bí ngô vào nấu thêm 8 phút, nêm muối vừa ăn và rắc hành lá.

## #68 — Rau muống xào tỏi giòn xanh (SIDE_DISH, 10 phút)
- **Bước 1**: Nhặt rau muống khúc vừa ăn, chần nhanh qua nước sôi có chút muối rồi ngâm nước lạnh.
- **Bước 2**: Phi thơm 2/3 lượng tỏi đập dập, cho rau vào xào lửa lớn 1 phút cùng dầu hào.
- **Bước 3**: Cho phần tỏi còn lại vào đảo đều cho dậy mùi rồi tắt bếp.

## #69 — Cải thìa xào nấm đông cô dầu hào (SIDE_DISH, 12 phút)
- **Bước 1**: Chẻ đôi cải thìa, chần nước sôi 1 phút rồi xếp ra đĩa.
- **Bước 2**: Phi thơm tỏi, xào nấm hương với dầu hào và chút nước bột năng pha loãng.
- **Bước 3**: Rưới sốt nấm óng mượt lên đĩa cải thìa và dùng nóng.

## #70 — Đậu hũ non hấp trứng thịt băm (SIDE_DISH, 18 phút)
- **Bước 1**: Cắt khoanh đậu hũ non xếp vào đĩa sâu lòng.
- **Bước 2**: Đánh tan trứng gà với chút nước lọc và xào sơ thịt băm rồi rải lên mặt đậu.
- **Bước 3**: Hấp cách thủy 12 phút, rưới nước tương và rắc hành lá trước khi thưởng thức.

## #71 — Gỏi xoài xanh tôm khô giòn ngọt (APPETIZER, 15 phút)
- **Bước 1**: Gọt vỏ xoài, bào sợi dài. Luộc chín tôm và giã dập lạc rang.
- **Bước 2**: Pha nước mắm đường tỏi ớt chua ngọt vừa vị.
- **Bước 3**: Trộn đều xoài, tôm với nước sốt, rắc lạc rang lên trên.

## #72 — Salad ức gà bơ dầu giấm healthy (APPETIZER, 15 phút)
- **Bước 1**: Áp chảo chín ức gà rồi thái lát mỏng vừa ăn.
- **Bước 2**: Rửa sạch xà lách, cắt miếng bơ và cà chua.
- **Bước 3**: Pha giấm gạo, mật ong và chút muối tiêu rồi rưới đều lên salad.

## #73 — Trà chanh sả mật ong giải nhiệt (DRINK, 10 phút)
- **Bước 1**: Đập dập sả đun sôi với 400ml nước trong 5 phút rồi hãm trà xanh 3 phút, lọc bã.
- **Bước 2**: Để nước trà ấm rồi khuấy đều cùng mật ong và nước cốt chanh.
- **Bước 3**: Thêm đá viên và vài lát chanh tươi để thưởng thức mát lạnh.

## #74 — Sữa chua trái cây hạt chia (DESSERT, 5 phút)
- **Bước 1**: Rửa sạch dâu tây cắt đôi, chuối thái lát tròn vừa ăn.
- **Bước 2**: Múc sữa chua ra bát, rắc hạt chia lên trên cho nở nhẹ 3 phút.
- **Bước 3**: Xếp hoa quả lên mặt và rưới một chút mật ong.

## #75 — Bánh chuối yến mạch áp chảo (DESSERT, 15 phút)
- **Bước 1**: Nghiền nhuyễn chuối chín rồi trộn đều cùng trứng gà và yến mạch để 5 phút cho nở.
- **Bước 2**: Làm nóng chảo chống dính lửa nhỏ, múc từng muôi bột vào áp chảo 2 phút mỗi mặt.
- **Bước 3**: Xếp bánh ra đĩa, rưới mật ong và trang trí vài lát chuối tươi.

## #76 — Chè đậu xanh hạt sen thanh mát (DESSERT, 35 phút)
- **Bước 1**: Ngâm đậu xanh và hạt sen 1 giờ cho nhanh mềm rồi rửa sạch.
- **Bước 2**: Ninh hạt sen trước 15 phút rồi cho đậu xanh vào nấu mềm nhừ.
- **Bước 3**: Thêm đường khuấy tan, chan chút nước cốt dừa khi ăn nóng hoặc lạnh.

## #77 — Chè ngô nước cốt dừa dẻo thơm (DESSERT, 25 phút)
- **Bước 1**: Tách hạt ngô ngọt, đun sôi cùi ngô lấy nước ngọt thanh rồi vớt bỏ cùi.
- **Bước 2**: Cho hạt ngô vào nấu chín mềm, thêm đường và nước bột năng khuấy sánh.
- **Bước 3**: Múc chè ra chén, rưới nước cốt dừa béo thơm lên mặt.

## #78 — Sinh tố bơ xoài sữa chua (DESSERT, 7 phút)
- **Bước 1**: Tách thịt bơ và xoài chín cắt nhỏ.
- **Bước 2**: Cho tất cả nguyên liệu cùng ít đá bào vào máy xay nhuyễn mịn.
- **Bước 3**: Rót ra ly thưởng thức ngay.

## #79 — Táo áp chảo mật ong bột quế (DESSERT, 12 phút)
- **Bước 1**: Táo rửa sạch bỏ lõi, cắt múi cau dày đều, vắt ít nước chanh để không thâm.
- **Bước 2**: Áp chảo táo lửa vừa với mật ong và bột quế trong 6-7 phút đến khi táo mềm bóng.
- **Bước 3**: Bày ra đĩa, có thể ăn kèm một muỗng sữa chua.

## #80 — Thanh long sữa chua hạt điều giòn (DESSERT, 5 phút)
- **Bước 1**: Cắt thanh long thành khối vuông nhỏ, để ngăn mát 15 phút nếu thích lạnh.
- **Bước 2**: Cho thanh long vào bát, rưới sữa chua và rắc hạt điều giã dập lên trên.

## #81 — Chè đậu đỏ nước cốt dừa (DESSERT, 45 phút)
- **Bước 1**: Ngâm đậu đỏ qua đêm hoặc 3 giờ, sau đó ninh lửa nhỏ 35 phút đến khi hạt bở mềm.
- **Bước 2**: Thêm đường vào rim nhẹ 10 phút cho hạt đậu ngấm ngọt.
- **Bước 3**: Múc ra ly và chan nước cốt dừa nấu cùng chút muối lên trên.
