'use strict';

require('dotenv').config();
const { prisma } = require('../src/config/db');

const FOOD_IMAGES = {
    noodleSoup: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleSoup.jpg',
    noodleBowl: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950724/app-goi-y/recipes/seed_noodleBowl.jpg',
    soup: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950725/app-goi-y/recipes/seed_soup.jpg',
    salmon: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_salmon.jpg',
    chicken: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950726/app-goi-y/recipes/seed_chicken.jpg',
    grilledMeat: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950727/app-goi-y/recipes/seed_grilledMeat.jpg',
    savoryMeat: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950728/app-goi-y/recipes/seed_savoryMeat.jpg',
    salad: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950729/app-goi-y/recipes/seed_salad.jpg',
    veggieBowl: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950730/app-goi-y/recipes/seed_veggieBowl.jpg',
    greenVeggie: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950730/app-goi-y/recipes/seed_greenVeggie.jpg',
    egg: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950731/app-goi-y/recipes/seed_egg.jpg',
    ricePlate: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950732/app-goi-y/recipes/seed_ricePlate.jpg',
    feast: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950733/app-goi-y/recipes/seed_feast.jpg',
    seafood: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950734/app-goi-y/recipes/seed_seafood.jpg',
    yogurtDessert: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_yogurtDessert.jpg',
    pancakeDessert: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950735/app-goi-y/recipes/seed_pancakeDessert.jpg',
    sweetDessert: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950736/app-goi-y/recipes/seed_sweetDessert.jpg',
    drink: 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950737/app-goi-y/recipes/seed_drink.jpg',
};

const NEW_INGREDIENTS = [
    { name: 'Thịt heo xay', type: 'MEAT', is_common: true, keywords: 'thịt heo xay, thịt băm, thịt lợn xay' },
    { name: 'Sườn non heo', type: 'MEAT', is_common: true, keywords: 'sườn non, sườn heo, sườn lợn' },
    { name: 'Thịt vịt', type: 'MEAT', is_common: false, keywords: 'thịt vịt, vịt' },
    { name: 'Cá lóc', type: 'MEAT', is_common: true, keywords: 'cá lóc, cá quả' },
    { name: 'Cá basa', type: 'MEAT', is_common: true, keywords: 'cá basa, phi lê cá basa' },
    { name: 'Nghêu', type: 'MEAT', is_common: true, keywords: 'nghêu, ngao' },
    { name: 'Chả lụa', type: 'MEAT', is_common: true, keywords: 'chả lụa, giò lụa' },
    { name: 'Trứng cút', type: 'OTHER', is_common: true, keywords: 'trứng cút' },
    { name: 'Đậu hũ non', type: 'OTHER', is_common: true, keywords: 'đậu hũ non, đậu phụ non' },
    { name: 'Phở tươi', type: 'STARCH', is_common: true, keywords: 'bánh phở, phở tươi' },
    { name: 'Miến dong', type: 'STARCH', is_common: true, keywords: 'miến, miến dong' },
    { name: 'Hủ tiếu', type: 'STARCH', is_common: true, keywords: 'hủ tiếu' },
    { name: 'Bánh tráng', type: 'STARCH', is_common: true, keywords: 'bánh tráng, vỏ nem' },
    { name: 'Khoai môn', type: 'STARCH', is_common: true, keywords: 'khoai môn' },
    { name: 'Rau ngót', type: 'VEGETABLE', is_common: true, keywords: 'rau ngót, bồ ngót' },
    { name: 'Rau cải ngọt', type: 'VEGETABLE', is_common: true, keywords: 'cải ngọt, rau cải ngọt' },
    { name: 'Cải thảo', type: 'VEGETABLE', is_common: true, keywords: 'cải thảo' },
    { name: 'Bầu', type: 'VEGETABLE', is_common: true, keywords: 'quả bầu, bầu' },
    { name: 'Mướp hương', type: 'VEGETABLE', is_common: true, keywords: 'mướp, mướp hương' },
    { name: 'Đậu cô ve', type: 'VEGETABLE', is_common: true, keywords: 'đậu cô ve, đậu que' },
    { name: 'Nấm hương', type: 'VEGETABLE', is_common: true, keywords: 'nấm hương, nấm đông cô' },
    { name: 'Nấm rơm', type: 'VEGETABLE', is_common: true, keywords: 'nấm rơm' },
    { name: 'Dưa cải chua', type: 'VEGETABLE', is_common: true, keywords: 'dưa chua, dưa cải chua' },
    { name: 'Ngò rí', type: 'VEGETABLE', is_common: true, keywords: 'ngò rí, rau mùi' },
    { name: 'Hành tím', type: 'SPICE', is_common: true, keywords: 'hành tím, hành khô' },
    { name: 'Nghệ tươi', type: 'SPICE', is_common: true, keywords: 'nghệ, nghệ tươi' },
    { name: 'Nước tương', type: 'SPICE', is_common: true, keywords: 'nước tương, xì dầu' },
    { name: 'Giấm gạo', type: 'SPICE', is_common: true, keywords: 'giấm, giấm gạo' },
    { name: 'Sa tế', type: 'SPICE', is_common: true, keywords: 'sa tế' },
    { name: 'Mật ong', type: 'SPICE', is_common: true, keywords: 'mật ong' },
    { name: 'Nước cốt dừa', type: 'OTHER', is_common: true, keywords: 'nước cốt dừa, cốt dừa' },
    { name: 'Bột năng', type: 'STARCH', is_common: true, keywords: 'bột năng' },
    { name: 'Bột quế', type: 'SPICE', is_common: false, keywords: 'bột quế, quế' },
    { name: 'Hạt sen', type: 'OTHER', is_common: true, keywords: 'hạt sen' },
    { name: 'Đậu đỏ', type: 'STARCH', is_common: true, keywords: 'đậu đỏ' },
    { name: 'Chanh dây', type: 'FRUIT', is_common: true, keywords: 'chanh dây, chanh leo' },
    { name: 'Thanh long', type: 'FRUIT', is_common: true, keywords: 'thanh long' },
    { name: 'Trà xanh', type: 'OTHER', is_common: true, keywords: 'trà xanh, matcha, lá trà' },
];

const NEW_RECIPES = [
    // --- MAIN_DISH (12) ---
    {
        title: 'Phở bò tái chín thanh ngọt',
        description: 'Nước dùng xương bò ninh thơm gừng nướng, thịt bò thái mỏng chín tái mềm ngọt cùng bánh phở tươi.',
        dish_type: 'MAIN_DISH',
        cooking_time: 45,
        difficulty: 'MEDIUM',
        total_calories: 480,
        image_url: FOOD_IMAGES.noodleSoup,
        ingredients: [
            { name: 'Phở tươi', qty: 300, unit: 'g' },
            { name: 'Thịt bò nạc', qty: 200, unit: 'g' },
            { name: 'Hành tây', qty: 1, unit: 'củ' },
            { name: 'Gừng', qty: 1, unit: 'củ' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
            { name: 'Ngò rí', qty: 10, unit: 'g' },
            { name: 'Nước mắm', qty: 20, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Nướng thơm hành tây và gừng đập dập rồi cho vào nồi nước đun sôi 25 phút lấy vị ngọt thanh.' },
            { step: 2, content: 'Nêm nước mắm và chút muối vừa khẩu vị làm nước dùng phở.' },
            { step: 3, content: 'Chần bánh phở tươi qua nước sôi, xếp ra tô cùng thịt bò thái lát mỏng.' },
            { step: 4, content: 'Chan ngập nước dùng đang sôi sùng sục, rắc hành lá và ngò rí lên trên.' },
        ],
    },
    {
        title: 'Sườn non ram mặn ngọt',
        description: 'Sườn non heo thấm sốt nước mắm mật ong sánh óng, đậm đà cực kỳ hao cơm cho bữa tối gia đình.',
        dish_type: 'MAIN_DISH',
        cooking_time: 30,
        difficulty: 'EASY',
        total_calories: 520,
        image_url: FOOD_IMAGES.grilledMeat,
        ingredients: [
            { name: 'Sườn non heo', qty: 450, unit: 'g' },
            { name: 'Tỏi', qty: 3, unit: 'tép' },
            { name: 'Hành tím', qty: 2, unit: 'củ' },
            { name: 'Nước mắm', qty: 30, unit: 'ml' },
            { name: 'Mật ong', qty: 15, unit: 'ml' },
            { name: 'Tiêu', qty: 3, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Sườn non chặt miếng vừa ăn, chần sơ nước sôi 2 phút rồi rửa sạch.' },
            { step: 2, content: 'Ướp sườn với hành tím, tỏi băm, nước mắm, mật ong và tiêu trong 15 phút.' },
            { step: 3, content: 'Áp chảo sườn vàng xém hai mặt rồi đổ phần nước ướp cùng ít nước lọc vào rim lửa vừa.' },
            { step: 4, content: 'Đảo đều đến khi nước sốt keo sánh bao phủ miếng sườn là hoàn tất.' },
        ],
    },
    {
        title: 'Thịt kho tàu trứng cút',
        description: 'Ba chỉ heo mềm tan béo ngậy quyện trứng cút bùi bùi trong nước màu mật ong thơm nức.',
        dish_type: 'MAIN_DISH',
        cooking_time: 50,
        difficulty: 'MEDIUM',
        total_calories: 560,
        image_url: FOOD_IMAGES.ricePlate,
        ingredients: [
            { name: 'Thịt heo ba chỉ', qty: 400, unit: 'g' },
            { name: 'Trứng cút', qty: 10, unit: 'quả' },
            { name: 'Hành tím', qty: 2, unit: 'củ' },
            { name: 'Nước mắm', qty: 35, unit: 'ml' },
            { name: 'Đường', qty: 15, unit: 'g' },
            { name: 'Tiêu', qty: 3, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Luộc chín trứng cút, bóc vỏ. Thịt ba chỉ cắt khối vuông 3cm, ướp hành tím, nước mắm, tiêu.' },
            { step: 2, content: 'Thắng đường với chút dầu ăn tạo màu cánh gián đẹp mắt, cho thịt vào đảo săn.' },
            { step: 3, content: 'Đổ nước ngập mặt thịt, kho lửa nhỏ 30 phút rồi thả trứng cút vào kho thêm 15 phút.' },
            { step: 4, content: 'Nêm lại vừa miệng, múc ra đĩa dùng kèm cơm trắng hoặc dưa cải chua.' },
        ],
    },
    {
        title: 'Cá lóc kho tiêu tỏi ớt',
        description: 'Thịt cá lóc chắc ngọt kho keo cùng tiêu sọ, nước mắm và hành tím thơm cay ấm bụng.',
        dish_type: 'MAIN_DISH',
        cooking_time: 30,
        difficulty: 'EASY',
        total_calories: 340,
        image_url: FOOD_IMAGES.salmon,
        ingredients: [
            { name: 'Cá lóc', qty: 400, unit: 'g' },
            { name: 'Nước mắm', qty: 30, unit: 'ml' },
            { name: 'Tiêu', qty: 8, unit: 'g' },
            { name: 'Hành tím', qty: 2, unit: 'củ' },
            { name: 'Ớt', qty: 1, unit: 'quả' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
        ],
        steps: [
            { step: 1, content: 'Làm sạch cá lóc, cắt khúc dày 2cm, ướp nước mắm, tiêu, hành tím băm trong 15 phút.' },
            { step: 2, content: 'Xếp cá vào nồi, thêm 100ml nước sôi và ớt đập dập, đun sôi rồi hạ lửa nhỏ.' },
            { step: 3, content: 'Kho liu riu 20 phút đến khi nước sánh sệt, rắc hành lá và tiêu xay trước khi tắt bếp.' },
        ],
    },
    {
        title: 'Tôm sú rim mặn ngọt',
        description: 'Tôm sú đỏ au giòn sần sật, vỏ bóng mượt thấm vị tỏi phi và nước mắm đậm đà.',
        dish_type: 'MAIN_DISH',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 290,
        image_url: FOOD_IMAGES.seafood,
        ingredients: [
            { name: 'Tôm sú', qty: 350, unit: 'g' },
            { name: 'Tỏi', qty: 3, unit: 'tép' },
            { name: 'Nước mắm', qty: 20, unit: 'ml' },
            { name: 'Đường', qty: 10, unit: 'g' },
            { name: 'Dầu ăn', qty: 10, unit: 'ml' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
        ],
        steps: [
            { step: 1, content: 'Cắt râu tôm, rút chỉ lưng, rửa sạch để ráo.' },
            { step: 2, content: 'Phi thơm tỏi băm với dầu ăn, cho tôm vào đảo nhanh trên lửa vừa.' },
            { step: 3, content: 'Thêm nước mắm và đường, đảo liên tục 5-7 phút đến khi tôm săn bóng, rắc hành lá.' },
        ],
    },
    {
        title: 'Gà xào nấm hương cải ngọt',
        description: 'Ức gà mềm ngọt xào cùng nấm hương thơm lừng và rau cải ngọt giòn xanh ít dầu mỡ.',
        dish_type: 'MAIN_DISH',
        cooking_time: 18,
        difficulty: 'EASY',
        total_calories: 310,
        image_url: FOOD_IMAGES.chicken,
        ingredients: [
            { name: 'Thịt gà ức', qty: 300, unit: 'g' },
            { name: 'Nấm hương', qty: 100, unit: 'g' },
            { name: 'Rau cải ngọt', qty: 200, unit: 'g' },
            { name: 'Dầu hào', qty: 15, unit: 'ml' },
            { name: 'Tỏi', qty: 2, unit: 'tép' },
            { name: 'Dầu ăn', qty: 10, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Thái lát ức gà ướp chút dầu hào. Nấm hương rửa sạch cắt đôi, cải ngọt cắt khúc.' },
            { step: 2, content: 'Phi thơm tỏi, xào gà săn chín tới rồi trút ra đĩa.' },
            { step: 3, content: 'Xào nấm hương và cải ngọt 2 phút trên lửa lớn, đổ gà vào đảo chung rồi nêm lại cho vừa.' },
        ],
    },
    {
        title: 'Mực xào cần tây cà rốt',
        description: 'Mực tươi giòn sần sật hòa quyện hương thơm đặc trưng của cần tây, hành tây và tiêu.',
        dish_type: 'MAIN_DISH',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 270,
        image_url: FOOD_IMAGES.seafood,
        ingredients: [
            { name: 'Mực', qty: 300, unit: 'g' },
            { name: 'Cần tây', qty: 100, unit: 'g' },
            { name: 'Cà rốt', qty: 1, unit: 'củ' },
            { name: 'Hành tây', qty: 0.5, unit: 'củ' },
            { name: 'Tỏi', qty: 2, unit: 'tép' },
            { name: 'Dầu hào', qty: 15, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Mực làm sạch, khứa vảy rồng, chần nhanh qua nước sôi có vài lát gừng rồi vớt ra.' },
            { step: 2, content: 'Cần tây cắt khúc, cà rốt thái lát mỏng, hành tây bổ múi cau.' },
            { step: 3, content: 'Phi thơm tỏi, xào cà rốt và hành tây 2 phút, thêm mực, cần tây và dầu hào đảo lửa lớn 2 phút.' },
        ],
    },
    {
        title: 'Miến xào tôm mực hải sản',
        description: 'Sợi miến dong dai tơi không bết dính, xào cùng tôm mực ngọt thịt và rau cải thảo.',
        dish_type: 'MAIN_DISH',
        cooking_time: 20,
        difficulty: 'MEDIUM',
        total_calories: 430,
        image_url: FOOD_IMAGES.noodleBowl,
        ingredients: [
            { name: 'Miến dong', qty: 150, unit: 'g' },
            { name: 'Tôm', qty: 150, unit: 'g' },
            { name: 'Mực', qty: 150, unit: 'g' },
            { name: 'Cải thảo', qty: 120, unit: 'g' },
            { name: 'Cà rốt', qty: 0.5, unit: 'củ' },
            { name: 'Nước tương', qty: 20, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Ngâm miến dong nước ấm 10 phút cho mềm, cắt ngắn vừa ăn rồi trộn chút dầu ăn cho tơi.' },
            { step: 2, content: 'Xào chín tôm, mực với tỏi băm và nước tương rồi cho ra đĩa.' },
            { step: 3, content: 'Xào cải thảo và cà rốt sợi, trút miến và hải sản vào đảo đều lửa vừa 3 phút.' },
        ],
    },
    {
        title: 'Cơm chiên trứng chả lụa đậu cô ve',
        description: 'Cơm chiên hạt tơi vàng óng ánh quyện trứng gà, chả lụa thái hạt lựu và đậu cô ve giòn ngọt.',
        dish_type: 'MAIN_DISH',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 490,
        image_url: FOOD_IMAGES.ricePlate,
        ingredients: [
            { name: 'Gạo tẻ', qty: 200, unit: 'g' },
            { name: 'Trứng gà', qty: 2, unit: 'quả' },
            { name: 'Chả lụa', qty: 100, unit: 'g' },
            { name: 'Đậu cô ve', qty: 80, unit: 'g' },
            { name: 'Cà rốt', qty: 0.5, unit: 'củ' },
            { name: 'Nước tương', qty: 15, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Trộn cơm nguội với 1 lòng đỏ trứng để hạt cơm tơi vàng.' },
            { step: 2, content: 'Thái hạt lựu chả lụa, đậu cô ve và cà rốt rồi xào nhanh với tỏi.' },
            { step: 3, content: 'Đổ cơm vào đảo săn trên lửa lớn, thêm trứng còn lại và nước tương đảo thơm.' },
        ],
    },
    {
        title: 'Thịt viên sốt cà chua nấm rơm',
        description: 'Viên thịt heo băm mềm thơm quyện trong nước sốt cà chua sánh mịn ăn kèm cơm nóng hoặc bánh mì.',
        dish_type: 'MAIN_DISH',
        cooking_time: 25,
        difficulty: 'EASY',
        total_calories: 410,
        image_url: FOOD_IMAGES.savoryMeat,
        ingredients: [
            { name: 'Thịt heo xay', qty: 300, unit: 'g' },
            { name: 'Cà chua', qty: 3, unit: 'quả' },
            { name: 'Nấm rơm', qty: 100, unit: 'g' },
            { name: 'Hành tím', qty: 2, unit: 'củ' },
            { name: 'Nước mắm', qty: 15, unit: 'ml' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
        ],
        steps: [
            { step: 1, content: 'Trộn thịt heo xay với hành tím băm, nước mắm, tiêu rồi vo viên tròn vừa ăn.' },
            { step: 2, content: 'Áp chảo sơ các viên thịt cho săn mặt ngoài.' },
            { step: 3, content: 'Xào nhuyễn cà chua thành sốt sệt, thả thịt viên và nấm rơm vào om nhỏ lửa 12 phút, rắc hành lá.' },
        ],
    },
    {
        title: 'Ức gà nướng mật ong chanh sả',
        description: 'Ức gà áp chảo/nướng giữ trọn độ mọng nước bên trong, lớp ngoài vàng óng thơm mật ong và chanh sả.',
        dish_type: 'MAIN_DISH',
        cooking_time: 25,
        difficulty: 'EASY',
        total_calories: 320,
        image_url: FOOD_IMAGES.chicken,
        ingredients: [
            { name: 'Thịt gà ức', qty: 350, unit: 'g' },
            { name: 'Mật ong', qty: 20, unit: 'ml' },
            { name: 'Sả tươi', qty: 2, unit: 'củ' },
            { name: 'Chanh', qty: 0.5, unit: 'quả' },
            { name: 'Tỏi', qty: 2, unit: 'tép' },
            { name: 'Nước mắm', qty: 15, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Khứa nhẹ bề mặt ức gà, ướp với mật ong, sả tỏi băm, cốt chanh và nước mắm 15 phút.' },
            { step: 2, content: 'Nướng 180 độ C trong 18 phút hoặc áp chảo lửa nhỏ đậy nắp đến khi gà chín vàng.' },
            { step: 3, content: 'Thái lát xéo trình bày ra đĩa kèm rau xanh.' },
        ],
    },
    {
        title: 'Cá basa áp chảo sốt nghệ thì là',
        description: 'Phi lê cá basa béo mềm thơm nồng mùi nghệ tươi và thì là truyền thống cực hợp ăn cùng bún tươi.',
        dish_type: 'MAIN_DISH',
        cooking_time: 20,
        difficulty: 'MEDIUM',
        total_calories: 350,
        image_url: FOOD_IMAGES.salmon,
        ingredients: [
            { name: 'Cá basa', qty: 350, unit: 'g' },
            { name: 'Nghệ tươi', qty: 15, unit: 'g' },
            { name: 'Thì là', qty: 20, unit: 'g' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
            { name: 'Nước mắm', qty: 15, unit: 'ml' },
            { name: 'Dầu ăn', qty: 10, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Cắt cá basa miếng vuông, ướp nghệ tươi giã nhỏ và nước mắm trong 15 phút.' },
            { step: 2, content: 'Áp chảo cá vàng đều các mặt trong 6-8 phút.' },
            { step: 3, content: 'Cho hành lá cắt khúc và thì là vào đảo nhanh 30 giây rồi bắc ra.' },
        ],
    },

    // --- SIDE_DISH / SOUP / APPETIZER (10) ---
    {
        title: 'Canh chua nghêu cà chua thơm ngọt',
        description: 'Nước canh nghêu thanh mát tự nhiên, vị chua nhẹ từ cà chua và chanh giúp giải nhiệt ngày nóng.',
        dish_type: 'SOUP',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 140,
        image_url: FOOD_IMAGES.soup,
        ingredients: [
            { name: 'Nghêu', qty: 400, unit: 'g' },
            { name: 'Cà chua', qty: 2, unit: 'quả' },
            { name: 'Dứa', qty: 100, unit: 'g' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
            { name: 'Gừng', qty: 0.5, unit: 'củ' },
            { name: 'Muối', qty: 4, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Ngâm nghêu nước muối ớt cho nhả sạch cát rồi rửa sạch.' },
            { step: 2, content: 'Xào thơm cà chua và dứa thái lát, thêm 700ml nước đun sôi.' },
            { step: 3, content: 'Thả nghêu và gừng sợi vào đun sôi đến khi nghêu mở miệng, nêm muối và rắc hành lá.' },
        ],
    },
    {
        title: 'Canh rau ngót thịt heo băm',
        description: 'Món canh dân dã thanh mát, giàu chất xơ và ngọt nước từ thịt heo băm tươi.',
        dish_type: 'SOUP',
        cooking_time: 12,
        difficulty: 'EASY',
        total_calories: 165,
        image_url: FOOD_IMAGES.soup,
        ingredients: [
            { name: 'Rau ngót', qty: 200, unit: 'g' },
            { name: 'Thịt heo xay', qty: 120, unit: 'g' },
            { name: 'Hành tím', qty: 1, unit: 'củ' },
            { name: 'Nước mắm', qty: 10, unit: 'ml' },
            { name: 'Muối', qty: 3, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Tuốt lá rau ngót, rửa sạch rồi vò nhẹ để nấu canh mềm ngọt.' },
            { step: 2, content: 'Phi thơm hành tím, xào săn thịt heo xay với chút nước mắm.' },
            { step: 3, content: 'Thêm 700ml nước đun sôi, thả rau ngót vào nấu sôi lại 3 phút rồi nêm vừa miệng.' },
        ],
    },
    {
        title: 'Canh bầu nấu tôm tươi',
        description: 'Bầu xanh mềm ngọt kết hợp tôm băm tạo nên bát canh thanh dịu cực hợp mâm cơm trưa.',
        dish_type: 'SOUP',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 135,
        image_url: FOOD_IMAGES.soup,
        ingredients: [
            { name: 'Bầu', qty: 300, unit: 'g' },
            { name: 'Tôm', qty: 150, unit: 'g' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
            { name: 'Hành tím', qty: 1, unit: 'củ' },
            { name: 'Muối', qty: 4, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Gọt vỏ bầu, thái miếng hoặc băm sợi. Tôm bóc vỏ băm nhỏ với chút muối.' },
            { step: 2, content: 'Phi thơm hành tím, xào săn tôm rồi thêm nước đun sôi.' },
            { step: 3, content: 'Thả bầu vào nấu 3 phút đến khi vừa trong, rắc hành lá và tiêu.' },
        ],
    },
    {
        title: 'Canh bí đỏ đậu phộng thịt băm',
        description: 'Bí đỏ bở bùi, lạc bùi béo cùng thịt băm bổ dưỡng tốt cho trí não và tiêu hóa.',
        dish_type: 'SOUP',
        cooking_time: 20,
        difficulty: 'EASY',
        total_calories: 210,
        image_url: FOOD_IMAGES.soup,
        ingredients: [
            { name: 'Bí ngô', qty: 300, unit: 'g' },
            { name: 'Lạc', qty: 50, unit: 'g' },
            { name: 'Thịt heo xay', qty: 100, unit: 'g' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
            { name: 'Muối', qty: 4, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Giã dập lạc sống, bí ngô gọt vỏ cắt miếng vừa ăn.' },
            { step: 2, content: 'Đun sôi nước với thịt băm và lạc 10 phút cho lạc mềm.' },
            { step: 3, content: 'Cho bí ngô vào nấu thêm 8 phút, nêm muối vừa ăn và rắc hành lá.' },
        ],
    },
    {
        title: 'Rau muống xào tỏi giòn xanh',
        description: 'Cọng rau muống xanh mướt giữ độ giòn sần sật, dậy mùi tỏi phi thơm nức.',
        dish_type: 'SIDE_DISH',
        cooking_time: 10,
        difficulty: 'EASY',
        total_calories: 110,
        image_url: FOOD_IMAGES.greenVeggie,
        ingredients: [
            { name: 'Rau muống', qty: 300, unit: 'g' },
            { name: 'Tỏi', qty: 4, unit: 'tép' },
            { name: 'Dầu ăn', qty: 10, unit: 'ml' },
            { name: 'Dầu hào', qty: 10, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Nhặt rau muống khúc vừa ăn, chần nhanh qua nước sôi có chút muối rồi ngâm nước lạnh.' },
            { step: 2, content: 'Phi thơm 2/3 lượng tỏi đập dập, cho rau vào xào lửa lớn 1 phút cùng dầu hào.' },
            { step: 3, content: 'Cho phần tỏi còn lại vào đảo đều cho dậy mùi rồi tắt bếp.' },
        ],
    },
    {
        title: 'Cải thìa xào nấm đông cô dầu hào',
        description: 'Món rau xào nhà hàng bóng đẹp, cải thìa ngọt giòn quyện sốt dầu hào và nấm hương.',
        dish_type: 'SIDE_DISH',
        cooking_time: 12,
        difficulty: 'EASY',
        total_calories: 130,
        image_url: FOOD_IMAGES.veggieBowl,
        ingredients: [
            { name: 'Cải thìa', qty: 250, unit: 'g' },
            { name: 'Nấm hương', qty: 80, unit: 'g' },
            { name: 'Dầu hào', qty: 15, unit: 'ml' },
            { name: 'Tỏi', qty: 2, unit: 'tép' },
            { name: 'Bột năng', qty: 5, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Chẻ đôi cải thìa, chần nước sôi 1 phút rồi xếp ra đĩa.' },
            { step: 2, content: 'Phi thơm tỏi, xào nấm hương với dầu hào và chút nước bột năng pha loãng.' },
            { step: 3, content: 'Rưới sốt nấm óng mượt lên đĩa cải thìa và dùng nóng.' },
        ],
    },
    {
        title: 'Đậu hũ non hấp trứng thịt băm',
        description: 'Đậu hũ non mịn như tào phớ hòa cùng trứng gà và thịt băm hấp chín rất dễ tiêu.',
        dish_type: 'SIDE_DISH',
        cooking_time: 18,
        difficulty: 'EASY',
        total_calories: 230,
        image_url: FOOD_IMAGES.egg,
        ingredients: [
            { name: 'Đậu hũ non', qty: 200, unit: 'g' },
            { name: 'Trứng gà', qty: 2, unit: 'quả' },
            { name: 'Thịt heo xay', qty: 80, unit: 'g' },
            { name: 'Nước tương', qty: 15, unit: 'ml' },
            { name: 'Hành lá', qty: 2, unit: 'nhánh' },
        ],
        steps: [
            { step: 1, content: 'Cắt khoanh đậu hũ non xếp vào đĩa sâu lòng.' },
            { step: 2, content: 'Đánh tan trứng gà với chút nước lọc và xào sơ thịt băm rồi rải lên mặt đậu.' },
            { step: 3, content: 'Hấp cách thủy 12 phút, rưới nước tương và rắc hành lá trước khi thưởng thức.' },
        ],
    },
    {
        title: 'Gỏi xoài xanh tôm khô giòn ngọt',
        description: 'Xoài bào sợi chua giòn kết hợp tôm, lạc rang và nước mắm chua ngọt kích thích vị giác.',
        dish_type: 'APPETIZER',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 180,
        image_url: FOOD_IMAGES.salad,
        ingredients: [
            { name: 'Xoài', qty: 1, unit: 'quả' },
            { name: 'Tôm', qty: 100, unit: 'g' },
            { name: 'Lạc', qty: 30, unit: 'g' },
            { name: 'Nước mắm', qty: 20, unit: 'ml' },
            { name: 'Đường', qty: 15, unit: 'g' },
            { name: 'Ớt', qty: 1, unit: 'quả' },
        ],
        steps: [
            { step: 1, content: 'Gọt vỏ xoài, bào sợi dài. Luộc chín tôm và giã dập lạc rang.' },
            { step: 2, content: 'Pha nước mắm đường tỏi ớt chua ngọt vừa vị.' },
            { step: 3, content: 'Trộn đều xoài, tôm với nước sốt, rắc lạc rang lên trên.' },
        ],
    },
    {
        title: 'Salad ức gà bơ dầu giấm healthy',
        description: 'Bữa phụ hoặc bữa tối ít tinh bột giàu chất béo tốt từ quả bơ và protein từ ức gà.',
        dish_type: 'APPETIZER',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 290,
        image_url: FOOD_IMAGES.salad,
        ingredients: [
            { name: 'Thịt gà ức', qty: 150, unit: 'g' },
            { name: 'Bơ', qty: 0.5, unit: 'quả' },
            { name: 'Xà lách', qty: 120, unit: 'g' },
            { name: 'Cà chua', qty: 1, unit: 'quả' },
            { name: 'Giấm gạo', qty: 15, unit: 'ml' },
            { name: 'Mật ong', qty: 10, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Áp chảo chín ức gà rồi thái lát mỏng vừa ăn.' },
            { step: 2, content: 'Rửa sạch xà lách, cắt miếng bơ và cà chua.' },
            { step: 3, content: 'Pha giấm gạo, mật ong và chút muối tiêu rồi rưới đều lên salad.' },
        ],
    },
    {
        title: 'Trà chanh sả mật ong giải nhiệt',
        description: 'Thức uống thanh lọc cơ thể với hương sả tươi, chanh thanh mát và vị ngọt dịu từ mật ong.',
        dish_type: 'DRINK',
        cooking_time: 10,
        difficulty: 'EASY',
        total_calories: 95,
        image_url: FOOD_IMAGES.drink,
        ingredients: [
            { name: 'Trà xanh', qty: 10, unit: 'g' },
            { name: 'Sả tươi', qty: 2, unit: 'củ' },
            { name: 'Chanh', qty: 1, unit: 'quả' },
            { name: 'Mật ong', qty: 20, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Đập dập sả đun sôi với 400ml nước trong 5 phút rồi hãm trà xanh 3 phút, lọc bã.' },
            { step: 2, content: 'Để nước trà ấm rồi khuấy đều cùng mật ong và nước cốt chanh.' },
            { step: 3, content: 'Thêm đá viên và vài lát chanh tươi để thưởng thức mát lạnh.' },
        ],
    },

    // --- DESSERT (8 món tráng miệng — bổ sung nhóm DESSERT đang trống!) ---
    {
        title: 'Sữa chua trái cây hạt chia',
        description: 'Sữa chua mát lạnh kết hợp dâu tây, chuối, táo và hạt chia giàu chất xơ tốt cho vóc dáng.',
        dish_type: 'DESSERT',
        cooking_time: 5,
        difficulty: 'EASY',
        total_calories: 185,
        image_url: FOOD_IMAGES.yogurtDessert,
        ingredients: [
            { name: 'Sữa chua', qty: 150, unit: 'g' },
            { name: 'Dâu tây', qty: 80, unit: 'g' },
            { name: 'Chuối', qty: 1, unit: 'quả' },
            { name: 'Hạt chia', qty: 10, unit: 'g' },
            { name: 'Mật ong', qty: 10, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Rửa sạch dâu tây cắt đôi, chuối thái lát tròn vừa ăn.' },
            { step: 2, content: 'Múc sữa chua ra bát, rắc hạt chia lên trên cho nở nhẹ 3 phút.' },
            { step: 3, content: 'Xếp hoa quả lên mặt và rưới một chút mật ong.' },
        ],
    },
    {
        title: 'Bánh chuối yến mạch áp chảo',
        description: 'Bánh chuối thơm mềm không cần lò nướng, làm từ yến mạch nguyên chất phù hợp ăn sáng hoặc tráng miệng.',
        dish_type: 'DESSERT',
        cooking_time: 15,
        difficulty: 'EASY',
        total_calories: 240,
        image_url: FOOD_IMAGES.pancakeDessert,
        ingredients: [
            { name: 'Chuối', qty: 2, unit: 'quả' },
            { name: 'Yến mạch', qty: 80, unit: 'g' },
            { name: 'Trứng gà', qty: 1, unit: 'quả' },
            { name: 'Mật ong', qty: 15, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Nghiền nhuyễn chuối chín rồi trộn đều cùng trứng gà và yến mạch để 5 phút cho nở.' },
            { step: 2, content: 'Làm nóng chảo chống dính lửa nhỏ, múc từng muôi bột vào áp chảo 2 phút mỗi mặt.' },
            { step: 3, content: 'Xếp bánh ra đĩa, rưới mật ong và trang trí vài lát chuối tươi.' },
        ],
    },
    {
        title: 'Chè đậu xanh hạt sen thanh mát',
        description: 'Đậu xanh bùi thơm cùng hạt sen ninh mềm trong nước đường phèn thanh dịu giải nhiệt mùa hè.',
        dish_type: 'DESSERT',
        cooking_time: 35,
        difficulty: 'MEDIUM',
        total_calories: 220,
        image_url: FOOD_IMAGES.sweetDessert,
        ingredients: [
            { name: 'Đậu xanh', qty: 150, unit: 'g' },
            { name: 'Hạt sen', qty: 80, unit: 'g' },
            { name: 'Đường', qty: 45, unit: 'g' },
            { name: 'Nước cốt dừa', qty: 30, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Ngâm đậu xanh và hạt sen 1 giờ cho nhanh mềm rồi rửa sạch.' },
            { step: 2, content: 'Ninh hạt sen trước 15 phút rồi cho đậu xanh vào nấu mềm nhừ.' },
            { step: 3, content: 'Thêm đường khuấy tan, chan chút nước cốt dừa khi ăn nóng hoặc lạnh.' },
        ],
    },
    {
        title: 'Chè ngô nước cốt dừa dẻo thơm',
        description: 'Hạt ngô ngọt giòn hòa quyện nước cốt dừa béo ngậy và bột năng sánh dẻo.',
        dish_type: 'DESSERT',
        cooking_time: 25,
        difficulty: 'EASY',
        total_calories: 250,
        image_url: FOOD_IMAGES.sweetDessert,
        ingredients: [
            { name: 'Ngô', qty: 2, unit: 'bắp' },
            { name: 'Nước cốt dừa', qty: 80, unit: 'ml' },
            { name: 'Bột năng', qty: 25, unit: 'g' },
            { name: 'Đường', qty: 40, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Tách hạt ngô ngọt, đun sôi cùi ngô lấy nước ngọt thanh rồi vớt bỏ cùi.' },
            { step: 2, content: 'Cho hạt ngô vào nấu chín mềm, thêm đường và nước bột năng khuấy sánh.' },
            { step: 3, content: 'Múc chè ra chén, rưới nước cốt dừa béo thơm lên mặt.' },
        ],
    },
    {
        title: 'Sinh tố bơ xoài sữa chua',
        description: 'Sinh tố sánh mịn tự nhiên từ bơ béo ngậy, xoài chín ngọt và sữa chua mát dịu.',
        dish_type: 'DESSERT',
        cooking_time: 7,
        difficulty: 'EASY',
        total_calories: 230,
        image_url: FOOD_IMAGES.drink,
        ingredients: [
            { name: 'Bơ', qty: 1, unit: 'quả' },
            { name: 'Xoài', qty: 0.5, unit: 'quả' },
            { name: 'Sữa chua', qty: 100, unit: 'g' },
            { name: 'Sữa đặc', qty: 15, unit: 'ml' },
        ],
        steps: [
            { step: 1, content: 'Tách thịt bơ và xoài chín cắt nhỏ.' },
            { step: 2, content: 'Cho tất cả nguyên liệu cùng ít đá bào vào máy xay nhuyễn mịn.' },
            { step: 3, content: 'Rót ra ly thưởng thức ngay.' },
        ],
    },
    {
        title: 'Táo áp chảo mật ong bột quế',
        description: 'Những lát táo ấm mềm thơm nức mùi quế và mật ong, món tráng miệng nhẹ nhàng kiểu Âu.',
        dish_type: 'DESSERT',
        cooking_time: 12,
        difficulty: 'EASY',
        total_calories: 160,
        image_url: FOOD_IMAGES.pancakeDessert,
        ingredients: [
            { name: 'Táo', qty: 2, unit: 'quả' },
            { name: 'Mật ong', qty: 20, unit: 'ml' },
            { name: 'Bột quế', qty: 3, unit: 'g' },
            { name: 'Chanh', qty: 0.5, unit: 'quả' },
        ],
        steps: [
            { step: 1, content: 'Táo rửa sạch bỏ lõi, cắt múi cau dày đều, vắt ít nước chanh để không thâm.' },
            { step: 2, content: 'Áp chảo táo lửa vừa với mật ong và bột quế trong 6-7 phút đến khi táo mềm bóng.' },
            { step: 3, content: 'Bày ra đĩa, có thể ăn kèm một muỗng sữa chua.' },
        ],
    },
    {
        title: 'Thanh long sữa chua hạt điều giòn',
        description: 'Tráng miệng tươi mát nhiều vitamin C kết hợp độ bùi giòn của hạt điều rang.',
        dish_type: 'DESSERT',
        cooking_time: 5,
        difficulty: 'EASY',
        total_calories: 175,
        image_url: FOOD_IMAGES.yogurtDessert,
        ingredients: [
            { name: 'Thanh long', qty: 1, unit: 'quả' },
            { name: 'Sữa chua', qty: 120, unit: 'g' },
            { name: 'Hạt điều', qty: 20, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Cắt thanh long thành khối vuông nhỏ, để ngăn mát 15 phút nếu thích lạnh.' },
            { step: 2, content: 'Cho thanh long vào bát, rưới sữa chua và rắc hạt điều giã dập lên trên.' },
        ],
    },
    {
        title: 'Chè đậu đỏ nước cốt dừa',
        description: 'Hạt đậu đỏ ninh mềm bở ngọt bùi quyện nước cốt dừa thơm béo chuẩn vị.',
        dish_type: 'DESSERT',
        cooking_time: 45,
        difficulty: 'MEDIUM',
        total_calories: 270,
        image_url: FOOD_IMAGES.sweetDessert,
        ingredients: [
            { name: 'Đậu đỏ', qty: 180, unit: 'g' },
            { name: 'Nước cốt dừa', qty: 80, unit: 'ml' },
            { name: 'Đường', qty: 50, unit: 'g' },
            { name: 'Muối', qty: 2, unit: 'g' },
        ],
        steps: [
            { step: 1, content: 'Ngâm đậu đỏ qua đêm hoặc 3 giờ, sau đó ninh lửa nhỏ 35 phút đến khi hạt bở mềm.' },
            { step: 2, content: 'Thêm đường vào rim nhẹ 10 phút cho hạt đậu ngấm ngọt.' },
            { step: 3, content: 'Múc ra ly và chan nước cốt dừa nấu cùng chút muối lên trên.' },
        ],
    },
];

const CURATED_MEAL_SETS = [
    {
        name: 'Mâm cơm gia đình truyền thống',
        meal_type: 'DINNER',
        goal_type: 'MAINTAIN',
        target_calories: 920,
        image_url: FOOD_IMAGES.feast,
        recipeTitles: ['Sườn non ram mặn ngọt', 'Canh rau ngót thịt heo băm', 'Rau muống xào tỏi giòn xanh', 'Sữa chua trái cây hạt chia'],
    },
    {
        name: 'Mâm cơm Eat Clean giảm cân nhẹ bụng',
        meal_type: 'LUNCH',
        goal_type: 'LOSE_WEIGHT',
        target_calories: 590,
        image_url: FOOD_IMAGES.salad,
        recipeTitles: ['Ức gà nướng mật ong chanh sả', 'Salad ức gà bơ dầu giấm healthy', 'Thanh long sữa chua hạt điều giòn'],
    },
    {
        name: 'Mâm tăng cơ giàu Protein sau tập',
        meal_type: 'DINNER',
        goal_type: 'GAIN_WEIGHT',
        target_calories: 1050,
        image_url: FOOD_IMAGES.chicken,
        recipeTitles: ['Gà xào nấm hương cải ngọt', 'Thịt viên sốt cà chua nấm rơm', 'Canh bí đỏ đậu phộng thịt băm', 'Bánh chuối yến mạch áp chảo'],
    },
    {
        name: 'Bữa sáng năng lượng 15 phút',
        meal_type: 'BREAKFAST',
        goal_type: 'MAINTAIN',
        target_calories: 650,
        image_url: FOOD_IMAGES.noodleSoup,
        recipeTitles: ['Phở bò tái chín thanh ngọt', 'Sữa chua trái cây hạt chia'],
    },
    {
        name: 'Bữa sáng Healthy thanh lọc',
        meal_type: 'BREAKFAST',
        goal_type: 'LOSE_WEIGHT',
        target_calories: 420,
        image_url: FOOD_IMAGES.pancakeDessert,
        recipeTitles: ['Bánh chuối yến mạch áp chảo', 'Trà chanh sả mật ong giải nhiệt', 'Táo áp chảo mật ong bột quế'],
    },
    {
        name: 'Mâm cơm cá lóc miền Tây dân dã',
        meal_type: 'LUNCH',
        goal_type: 'MAINTAIN',
        target_calories: 700,
        image_url: FOOD_IMAGES.salmon,
        recipeTitles: ['Cá lóc kho tiêu tỏi ớt', 'Canh bầu nấu tôm tươi', 'Rau muống xào tỏi giòn xanh', 'Chè đậu xanh hạt sen thanh mát'],
    },
    {
        name: 'Mâm hải sản cuối tuần tươi ngon',
        meal_type: 'DINNER',
        goal_type: 'GAIN_WEIGHT',
        target_calories: 930,
        image_url: FOOD_IMAGES.seafood,
        recipeTitles: ['Tôm sú rim mặn ngọt', 'Mực xào cần tây cà rốt', 'Canh chua nghêu cà chua thơm ngọt', 'Chè ngô nước cốt dừa dẻo thơm'],
    },
    {
        name: 'Mâm cơm văn phòng nấu nhanh 20 phút',
        meal_type: 'LUNCH',
        goal_type: 'MAINTAIN',
        target_calories: 730,
        image_url: FOOD_IMAGES.ricePlate,
        recipeTitles: ['Cơm chiên trứng chả lụa đậu cô ve', 'Canh rau ngót thịt heo băm', 'Trà chanh sả mật ong giải nhiệt'],
    },
    {
        name: 'Mâm thịt kho tàu chuẩn vị Tết',
        meal_type: 'DINNER',
        goal_type: 'GAIN_WEIGHT',
        target_calories: 920,
        image_url: FOOD_IMAGES.ricePlate,
        recipeTitles: ['Thịt kho tàu trứng cút', 'Cải thìa xào nấm đông cô dầu hào', 'Canh chua nghêu cà chua thơm ngọt', 'Chè đậu đỏ nước cốt dừa'],
    },
    {
        name: 'Mâm đạm nhẹ dễ tiêu cho buổi tối',
        meal_type: 'DINNER',
        goal_type: 'LOSE_WEIGHT',
        target_calories: 560,
        image_url: FOOD_IMAGES.egg,
        recipeTitles: ['Đậu hũ non hấp trứng thịt băm', 'Canh bầu nấu tôm tươi', 'Sinh tố bơ xoài sữa chua'],
    },
    {
        name: 'Mâm cá hồi Omega-3 giữ dáng',
        meal_type: 'LUNCH',
        goal_type: 'LOSE_WEIGHT',
        target_calories: 620,
        image_url: FOOD_IMAGES.salmon,
        recipeTitles: ['Cá hồi áp chảo', 'Cải thìa xào nấm đông cô dầu hào', 'Thanh long sữa chua hạt điều giòn'],
    },
    {
        name: 'Mâm miến hải sản đổi vị',
        meal_type: 'LUNCH',
        goal_type: 'MAINTAIN',
        target_calories: 790,
        image_url: FOOD_IMAGES.noodleBowl,
        recipeTitles: ['Miến xào tôm mực hải sản', 'Gỏi xoài xanh tôm khô giòn ngọt', 'Sữa chua trái cây hạt chia'],
    },
    {
        name: 'Mâm cá basa nghệ thì là chuẩn Bắc',
        meal_type: 'DINNER',
        goal_type: 'MAINTAIN',
        target_calories: 740,
        image_url: FOOD_IMAGES.salmon,
        recipeTitles: ['Cá basa áp chảo sốt nghệ thì là', 'Rau muống xào tỏi giòn xanh', 'Canh chua nghêu cà chua thơm ngọt', 'Chè ngô nước cốt dừa dẻo thơm'],
    },
    {
        name: 'Mâm cơm sườn non đầy đủ dinh dưỡng',
        meal_type: 'LUNCH',
        goal_type: 'GAIN_WEIGHT',
        target_calories: 950,
        image_url: FOOD_IMAGES.grilledMeat,
        recipeTitles: ['Sườn non ram mặn ngọt', 'Đậu hũ non hấp trứng thịt băm', 'Canh bầu nấu tôm tươi', 'Sinh tố bơ xoài sữa chua'],
    },
    {
        name: 'Mâm nhẹ buổi trưa ít tinh bột',
        meal_type: 'LUNCH',
        goal_type: 'LOSE_WEIGHT',
        target_calories: 610,
        image_url: FOOD_IMAGES.salad,
        recipeTitles: ['Salad ức gà bơ dầu giấm healthy', 'Đậu hũ non hấp trứng thịt băm', 'Trà chanh sả mật ong giải nhiệt'],
    },
    {
        name: 'Mâm tối gia đình đầm ấm cuối tuần',
        meal_type: 'DINNER',
        goal_type: 'GAIN_WEIGHT',
        target_calories: 1080,
        image_url: FOOD_IMAGES.feast,
        recipeTitles: ['Tôm sú rim mặn ngọt', 'Thịt viên sốt cà chua nấm rơm', 'Canh bí đỏ đậu phộng thịt băm', 'Chè đậu xanh hạt sen thanh mát'],
    },
];

const pickFallbackImageForExistingRecipe = (title, dishType) => {
    const t = String(title || '').toLowerCase();
    if (t.includes('phở') || t.includes('bún bò') || t.includes('bún cá')) return FOOD_IMAGES.noodleSoup;
    if (t.includes('bún') || t.includes('miến')) return FOOD_IMAGES.noodleBowl;
    if (t.includes('canh')) return FOOD_IMAGES.soup;
    if (t.includes('cá hồi') || t.includes('cá ')) return FOOD_IMAGES.salmon;
    if (t.includes('gà')) return FOOD_IMAGES.chicken;
    if (t.includes('bò')) return FOOD_IMAGES.grilledMeat;
    if (t.includes('trứng')) return FOOD_IMAGES.egg;
    if (t.includes('salad') || t.includes('nộm') || t.includes('gỏi')) return FOOD_IMAGES.salad;
    if (t.includes('đậu')) return FOOD_IMAGES.veggieBowl;
    if (t.includes('nước') || t.includes('trà')) return FOOD_IMAGES.drink;
    if (dishType === 'SOUP') return FOOD_IMAGES.soup;
    if (dishType === 'DESSERT') return FOOD_IMAGES.yogurtDessert;
    if (dishType === 'DRINK') return FOOD_IMAGES.drink;
    if (dishType === 'APPETIZER') return FOOD_IMAGES.salad;
    return FOOD_IMAGES.feast;
};

async function syncSequences() {
    await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('ingredient', 'ingredient_id'), COALESCE((SELECT MAX(ingredient_id) FROM ingredient), 1))`);
    await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('recipe', 'recipe_id'), COALESCE((SELECT MAX(recipe_id) FROM recipe), 1))`);
    await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('meal_set', 'meal_set_id'), COALESCE((SELECT MAX(meal_set_id) FROM meal_set), 1))`);
}

async function main() {
    await syncSequences();

    // 1. Insert new ingredients safely (case-insensitive dedup)
    let insertedIngredients = 0;
    for (const ing of NEW_INGREDIENTS) {
        const existing = await prisma.ingredient.findFirst({
            where: { name: { equals: ing.name, mode: 'insensitive' } },
            select: { ingredient_id: true },
        });
        if (!existing) {
            await prisma.ingredient.create({
                data: {
                    name: ing.name,
                    type: ing.type,
                    is_common: ing.is_common,
                    status: 'ACTIVE',
                    keywords: ing.keywords,
                },
            });
            insertedIngredients += 1;
        }
    }

    // Build case-insensitive ingredient lookup map
    const allIngredients = await prisma.ingredient.findMany({
        select: { ingredient_id: true, name: true },
        orderBy: { ingredient_id: 'asc' },
    });
    const ingredientMap = new Map();
    for (const ing of allIngredients) {
        const key = String(ing.name || '').trim().toLowerCase();
        if (!ingredientMap.has(key)) {
            ingredientMap.set(key, ing);
        }
    }

    // 2. Backfill missing image_url on existing recipes
    const existingRecipesWithoutImage = await prisma.recipe.findMany({
        where: { OR: [{ image_url: null }, { image_url: '' }] },
        select: { recipe_id: true, title: true, dish_type: true },
    });
    for (const r of existingRecipesWithoutImage) {
        await prisma.recipe.update({
            where: { recipe_id: r.recipe_id },
            data: { image_url: pickFallbackImageForExistingRecipe(r.title, r.dish_type) },
        });
    }

    // 3. Insert new recipes + recipe_ingredient_map + initial ratings/favorites
    const activeUsers = await prisma.app_user.findMany({
        where: { status: 'ACTIVE', deleted_at: null },
        select: { user_id: true },
        orderBy: { user_id: 'asc' },
        take: 10,
    });
    const fallbackUserIds = activeUsers.map((u) => u.user_id);
    const authorId = fallbackUserIds[0] || 1;

    let insertedRecipes = 0;
    const sampleComments = [
        'Món này rất dễ làm, gia vị vừa vặn và đưa cơm.',
        'Công thức trình bày rõ ràng, làm theo lần đầu đã thành công!',
        'Hương vị hài hòa, cả nhà mình rất thích món này.',
        'Nhanh gọn mà vẫn đủ dinh dưỡng, chắc chắn sẽ nấu lại.',
    ];

    for (let idx = 0; idx < NEW_RECIPES.length; idx += 1) {
        const item = NEW_RECIPES[idx];
        const existingRecipe = await prisma.recipe.findFirst({
            where: { title: { equals: item.title, mode: 'insensitive' } },
            select: { recipe_id: true },
        });

        if (existingRecipe) {
            continue;
        }

        const resolvedIngredientsJson = [];
        const resolvedIngredientIds = [];
        for (const ingRef of item.ingredients) {
            const found = ingredientMap.get(String(ingRef.name).trim().toLowerCase());
            if (!found) {
                throw new Error(`Không tìm thấy nguyên liệu "${ingRef.name}" cho món "${item.title}"`);
            }
            resolvedIngredientsJson.push({
                id: found.ingredient_id,
                name: found.name,
                qty: ingRef.qty,
                unit: ingRef.unit,
            });
            resolvedIngredientIds.push(found.ingredient_id);
        }

        const created = await prisma.recipe.create({
            data: {
                author_id: fallbackUserIds[idx % Math.max(1, fallbackUserIds.length)] || authorId,
                title: item.title,
                description: item.description,
                ingredients_json: resolvedIngredientsJson,
                steps_json: item.steps,
                dish_type: item.dish_type,
                image_url: item.image_url,
                total_calories: item.total_calories,
                cooking_time: item.cooking_time,
                difficulty: item.difficulty,
                status: 'APPROVED',
            },
            select: { recipe_id: true },
        });

        const uniqueIngIds = [...new Set(resolvedIngredientIds)];
        if (uniqueIngIds.length > 0) {
            await prisma.recipe_ingredient_map.createMany({
                data: uniqueIngIds.map((ingredient_id) => ({
                    recipe_id: created.recipe_id,
                    ingredient_id,
                })),
                skipDuplicates: true,
            });
        }

        // Seed 1-2 realistic ratings + 1 favorite so new recipes appear naturally in trending
        if (fallbackUserIds.length > 0) {
            const reviewerA = fallbackUserIds[idx % fallbackUserIds.length];
            const reviewerB = fallbackUserIds[(idx + 2) % fallbackUserIds.length];
            await prisma.rating.createMany({
                data: [
                    {
                        user_id: reviewerA,
                        recipe_id: created.recipe_id,
                        score: idx % 3 === 0 ? 5 : 4,
                        comment: sampleComments[idx % sampleComments.length],
                    },
                    ...(reviewerB !== reviewerA
                        ? [
                              {
                                  user_id: reviewerB,
                                  recipe_id: created.recipe_id,
                                  score: 5,
                                  comment: sampleComments[(idx + 1) % sampleComments.length],
                              },
                          ]
                        : []),
                ],
            });

            await prisma.favorite_recipe.createMany({
                data: [
                    {
                        user_id: reviewerA,
                        recipe_id: created.recipe_id,
                    },
                ],
                skipDuplicates: true,
            });
        }

        insertedRecipes += 1;
    }

    // 4. Insert curated meal sets + meal_set_recipe + favorite_meal_set for first user(s)
    const allRecipes = await prisma.recipe.findMany({
        where: { status: 'APPROVED' },
        select: { recipe_id: true, title: true, total_calories: true },
    });
    const recipeByTitle = new Map(
        allRecipes.map((r) => [String(r.title || '').trim().toLowerCase(), r])
    );

    let insertedMealSets = 0;
    for (let idx = 0; idx < CURATED_MEAL_SETS.length; idx += 1) {
        const ms = CURATED_MEAL_SETS[idx];
        const existingMealSet = await prisma.meal_set.findFirst({
            where: { name: { equals: ms.name, mode: 'insensitive' } },
            select: { meal_set_id: true },
        });
        if (existingMealSet) {
            continue;
        }

        const linkedRecipes = [...new Set(ms.recipeTitles)]
            .map((t) => recipeByTitle.get(t.trim().toLowerCase()))
            .filter(Boolean);

        if (linkedRecipes.length === 0) {
            continue;
        }

        const ownerId = fallbackUserIds[idx % Math.max(1, fallbackUserIds.length)] || authorId;
        const computedTotalCalories = linkedRecipes.reduce(
            (sum, r) => sum + (Number(r.total_calories) || 0),
            0
        );

        const createdSet = await prisma.meal_set.create({
            data: {
                name: ms.name,
                target_calories: ms.target_calories,
                total_calories: computedTotalCalories,
                meal_type: ms.meal_type,
                goal_type: ms.goal_type,
                user_id: ownerId,
                image_url: ms.image_url,
            },
            select: { meal_set_id: true },
        });

        await prisma.meal_set_recipe.createMany({
            data: linkedRecipes.map((r) => ({
                meal_set_id: createdSet.meal_set_id,
                recipe_id: r.recipe_id,
            })),
            skipDuplicates: true,
        });

        // Re-sync total_calories explicitly in case triggers differ
        await prisma.meal_set.update({
            where: { meal_set_id: createdSet.meal_set_id },
            data: { total_calories: computedTotalCalories },
        });

        // Seed favorite_meal_set for owner & admin user (user_id 1) on first few sets so Favorites tab shows curated combos
        if (idx < 6 && fallbackUserIds.includes(1)) {
            await prisma.favorite_meal_set.createMany({
                data: [{ user_id: 1, meal_set_id: createdSet.meal_set_id }],
                skipDuplicates: true,
            });
        }
        if (ownerId) {
            await prisma.favorite_meal_set.createMany({
                data: [{ user_id: ownerId, meal_set_id: createdSet.meal_set_id }],
                skipDuplicates: true,
            });
        }

        insertedMealSets += 1;
    }

    const [totalIng, totalRecipes, totalApproved, totalMealSets, totalMaps, totalFavMealSets] =
        await Promise.all([
            prisma.ingredient.count({ where: { status: 'ACTIVE' } }),
            prisma.recipe.count(),
            prisma.recipe.count({ where: { status: 'APPROVED' } }),
            prisma.meal_set.count(),
            prisma.recipe_ingredient_map.count(),
            prisma.favorite_meal_set.count(),
        ]);

    console.log({
        inserted: {
            ingredients: insertedIngredients,
            backfilledRecipeImages: existingRecipesWithoutImage.length,
            recipes: insertedRecipes,
            mealSets: insertedMealSets,
        },
        totalsAfterSeed: {
            activeIngredients: totalIng,
            allRecipes: totalRecipes,
            approvedRecipes: totalApproved,
            mealSets: totalMealSets,
            recipeIngredientMaps: totalMaps,
            favoriteMealSets: totalFavMealSets,
        },
    });

    await prisma.$disconnect();
}

main().catch(async (error) => {
    console.error('❌ Seed expand failed:', error);
    await prisma.$disconnect();
    process.exit(1);
});
