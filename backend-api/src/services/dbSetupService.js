'use strict';

const { prisma } = require('../config/db');

const INGREDIENT_STATUS_ACTIVE = 'ACTIVE';
const INGREDIENT_STATUS_HIDDEN = 'HIDDEN';

let ingredientSoftDeleteReady = false;
let recipeSubmissionTableReady = false;
let achievementTablesReady = false;
let mealPlanTablesReady = false;
let authSecurityReady = false;
let groceryTablesReady = false;

const ensureIngredientSoftDeleteReady = async () => {
    if (ingredientSoftDeleteReady) {
        return;
    }

    await prisma.$executeRawUnsafe(
        `ALTER TABLE ingredient
         ADD COLUMN IF NOT EXISTS status VARCHAR(20)
         CHECK (status IN ('ACTIVE', 'HIDDEN'))
         DEFAULT 'ACTIVE'`
    );

    await prisma.ingredient.updateMany({
        where: { status: null },
        data: { status: INGREDIENT_STATUS_ACTIVE },
    });

    ingredientSoftDeleteReady = true;
};

const ensureRecipeSubmissionTableReady = async () => {
    if (recipeSubmissionTableReady) {
        return;
    }

    await prisma.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS recipe_submission (
            submission_id SERIAL PRIMARY KEY,
            submitter_id INT NOT NULL REFERENCES app_user(user_id),
            title VARCHAR(150) NOT NULL,
            description TEXT,
            ingredients_json JSONB NOT NULL,
            steps_json JSONB NOT NULL,
            dish_type VARCHAR(100),
            image_url VARCHAR(500),
            temp_image_path VARCHAR(500),
            total_calories NUMERIC(6,2),
            cooking_time INT,
            difficulty VARCHAR(20),
            status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
            reject_reason TEXT,
            reviewed_by INT REFERENCES app_user(user_id),
            reviewed_at TIMESTAMP,
            linked_recipe_id INT REFERENCES recipe(recipe_id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`
    );

    await prisma.$executeRawUnsafe(
        `ALTER TABLE recipe_submission
         ADD COLUMN IF NOT EXISTS temp_image_path VARCHAR(500)`
    );

    recipeSubmissionTableReady = true;
};

const ensureAchievementTablesReady = async () => {
    if (achievementTablesReady) return;

    await prisma.$executeRawUnsafe(
        `ALTER TABLE app_user ADD COLUMN IF NOT EXISTS equipped_title VARCHAR(100)`
    );

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS achievement (
            achievement_id SERIAL PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            description TEXT,
            criteria_type VARCHAR(50) NOT NULL,
            criteria_value INT NOT NULL,
            title_reward VARCHAR(100),
            icon_url VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS user_achievement (
            user_id INT REFERENCES app_user(user_id) ON DELETE CASCADE,
            achievement_id INT REFERENCES achievement(achievement_id) ON DELETE CASCADE,
            progress INT DEFAULT 0,
            is_completed BOOLEAN DEFAULT FALSE,
            completed_at TIMESTAMP,
            PRIMARY KEY (user_id, achievement_id)
        )
    `);

    const count = await prisma.achievement.count();
    if (count === 0) {
        await prisma.achievement.createMany({
            data: [
                {
                    name: 'Người mới vào bếp',
                    description: 'Đăng tải 1 công thức được duyệt',
                    criteria_type: 'RECIPE_COUNT',
                    criteria_value: 1,
                    title_reward: 'Tập sự đầu bếp',
                },
                {
                    name: 'Đầu bếp nghiệp dư',
                    description: 'Đăng tải 5 công thức được duyệt',
                    criteria_type: 'RECIPE_COUNT',
                    criteria_value: 5,
                    title_reward: 'Đầu bếp nghiệp dư',
                },
                {
                    name: 'Vua đầu bếp',
                    description: 'Đăng tải 20 công thức được duyệt',
                    criteria_type: 'RECIPE_COUNT',
                    criteria_value: 20,
                    title_reward: 'Vua đầu bếp',
                },
                {
                    name: 'Người đánh giá tận tâm',
                    description: 'Gửi 5 đánh giá cho các công thức',
                    criteria_type: 'REVIEW_COUNT',
                    criteria_value: 5,
                    title_reward: 'Chuyên gia phê bình',
                },
                {
                    name: 'Kẻ sành ăn',
                    description: 'Lưu 10 công thức vào mục yêu thích',
                    criteria_type: 'FAVORITE_COUNT',
                    criteria_value: 10,
                    title_reward: 'Kẻ sành ăn',
                },
                {
                    name: 'Chuyên gia lên thực đơn',
                    description: 'Lưu 5 mâm cơm yêu thích',
                    criteria_type: 'MEAL_SET_COUNT',
                    criteria_value: 5,
                    title_reward: 'Kiến trúc sư món ăn',
                },
            ],
        });
    }

    achievementTablesReady = true;
};

const ensureMealPlanTablesReady = async () => {
    if (mealPlanTablesReady) return;

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS meal_plan (
            plan_id SERIAL PRIMARY KEY,
            user_id INT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
            plan_date DATE NOT NULL,
            note VARCHAR(255),
            reminder_time VARCHAR(10),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (user_id, plan_date)
        )
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS meal_plan_item (
            item_id SERIAL PRIMARY KEY,
            plan_id INT NOT NULL REFERENCES meal_plan(plan_id) ON DELETE CASCADE,
            meal_time VARCHAR(20) NOT NULL CHECK (meal_time IN ('breakfast', 'lunch', 'dinner')),
            recipe_id INT REFERENCES recipe(recipe_id) ON DELETE SET NULL,
            meal_set_id INT REFERENCES meal_set(meal_set_id) ON DELETE SET NULL,
            position INT DEFAULT 0,
            note VARCHAR(255),
            is_cooked BOOLEAN DEFAULT FALSE,
            cooked_at TIMESTAMP
        )
    `);

    await prisma.$executeRawUnsafe(
        `ALTER TABLE meal_plan_item ADD COLUMN IF NOT EXISTS is_cooked BOOLEAN DEFAULT FALSE`
    );
    await prisma.$executeRawUnsafe(
        `ALTER TABLE meal_plan_item ADD COLUMN IF NOT EXISTS cooked_at TIMESTAMP`
    );

    mealPlanTablesReady = true;
};

const ensureAuthSecurityReady = async () => {
    if (authSecurityReady) return;

    await prisma.$executeRawUnsafe(`
        ALTER TABLE app_user
        ADD COLUMN IF NOT EXISTS failed_login_attempts INT DEFAULT 0,
        ADD COLUMN IF NOT EXISTS last_failed_login_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS locked_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS locked_reason TEXT,
        ADD COLUMN IF NOT EXISTS password_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS two_factor_secret VARCHAR(255),
        ADD COLUMN IF NOT EXISTS two_factor_temp_secret VARCHAR(255)
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS login_history (
            history_id SERIAL PRIMARY KEY,
            user_id INT REFERENCES app_user(user_id) ON DELETE CASCADE,
            email VARCHAR(100),
            ip_address VARCHAR(50),
            device_info VARCHAR(150),
            is_success BOOLEAN DEFAULT FALSE,
            failure_reason VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS otp_verification (
            otp_id SERIAL PRIMARY KEY,
            user_id INT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
            purpose VARCHAR(30) NOT NULL,
            code_hash VARCHAR(255) NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            attempts INT DEFAULT 0,
            is_used BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS security_ban (
            ban_id SERIAL PRIMARY KEY,
            client_key VARCHAR(150) UNIQUE NOT NULL,
            ip_address VARCHAR(50),
            device_info VARCHAR(150),
            reason TEXT,
            request_count INT DEFAULT 0,
            banned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            expires_at TIMESTAMP NOT NULL,
            is_active BOOLEAN DEFAULT TRUE
        )
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS system_security_log (
            log_id SERIAL PRIMARY KEY,
            event_type VARCHAR(50) NOT NULL,
            ip_address VARCHAR(50),
            device_info VARCHAR(150),
            path VARCHAR(255),
            detail TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await prisma.$executeRawUnsafe(`
        ALTER TABLE refresh_token
        ADD COLUMN IF NOT EXISTS device_id VARCHAR(120)
    `);

    await prisma.$executeRawUnsafe(`
        ALTER TABLE refresh_token
        ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMP
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS login_approval_request (
            request_id SERIAL PRIMARY KEY,
            request_token VARCHAR(120) UNIQUE NOT NULL,
            user_id INT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
            device_id VARCHAR(120),
            device_info VARCHAR(150),
            ip_address VARCHAR(50),
            login_method VARCHAR(30) DEFAULT 'PASSWORD',
            status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
            approved_by_token_id INT,
            expires_at TIMESTAMP NOT NULL,
            resolved_at TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    authSecurityReady = true;
};

const ensureGroceryTablesReady = async () => {
    if (groceryTablesReady) return;

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS grocery_order (
            grocery_order_id SERIAL PRIMARY KEY,
            user_id INT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
            external_order_code VARCHAR(60) UNIQUE NOT NULL,
            supermarket_order_id INT,
            invoice_id INT,
            invoice_code VARCHAR(60),
            recipient_name VARCHAR(120) NOT NULL,
            phone VARCHAR(30) NOT NULL,
            shipping_address TEXT NOT NULL,
            to_district_id INT,
            to_ward_code VARCHAR(30),
            note TEXT,
            promo_code VARCHAR(50),
            distance_km NUMERIC(6,2) DEFAULT 3.5,
            estimated_subtotal NUMERIC(12,2) DEFAULT 0,
            confirmed_subtotal NUMERIC(12,2),
            estimated_shipping_fee NUMERIC(12,2) DEFAULT 0,
            actual_shipping_fee NUMERIC(12,2),
            discount_amount NUMERIC(12,2) DEFAULT 0,
            total_amount NUMERIC(12,2) DEFAULT 0,
            status VARCHAR(40) NOT NULL DEFAULT 'PENDING_CHECK',
            items_json JSONB NOT NULL,
            timeline_json JSONB,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS grocery_shipment (
            shipment_id SERIAL PRIMARY KEY,
            grocery_order_id INT UNIQUE NOT NULL REFERENCES grocery_order(grocery_order_id) ON DELETE CASCADE,
            carrier_code VARCHAR(30) DEFAULT 'GHN',
            carrier_name VARCHAR(100) DEFAULT 'Giao Hàng Nhanh (GHN)',
            ghn_order_code VARCHAR(80) UNIQUE,
            shop_id INT,
            cod_amount NUMERIC(12,2) DEFAULT 0,
            shipping_fee NUMERIC(12,2) DEFAULT 0,
            expected_delivery_time TIMESTAMP,
            ghn_status VARCHAR(50),
            shipper_info JSONB,
            raw_payload JSONB,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS grocery_order_event (
            event_id SERIAL PRIMARY KEY,
            grocery_order_id INT NOT NULL REFERENCES grocery_order(grocery_order_id) ON DELETE CASCADE,
            source VARCHAR(30) NOT NULL,
            status VARCHAR(50) NOT NULL,
            note TEXT,
            raw_payload JSONB,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    groceryTablesReady = true;
};

module.exports = {
    INGREDIENT_STATUS_ACTIVE,
    INGREDIENT_STATUS_HIDDEN,
    ensureIngredientSoftDeleteReady,
    ensureRecipeSubmissionTableReady,
    ensureAchievementTablesReady,
    ensureMealPlanTablesReady,
    ensureAuthSecurityReady,
    ensureGroceryTablesReady,
};
