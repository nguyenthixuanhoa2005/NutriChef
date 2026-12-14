'use strict';

const { prisma } = require('../config/db');
const AppError = require('../errors/AppError');
const { ensureGroceryTablesReady } = require('../services/dbSetupService');
const supermarketService = require('../services/supermarketService');
const ghnService = require('../services/ghnService');

const generateExternalOrderCode = () => {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `NC-${yy}${mm}${dd}-${rand}`;
};

const normalizeOrderItems = (items) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw new AppError('Vui lòng chọn ít nhất 1 sản phẩm để đặt đi chợ hộ.', 400);
    }
    return items.map((it) => {
        const qty = Number(it.quantity || 1);
        if (!Number.isFinite(qty) || qty <= 0) {
            throw new AppError('Số lượng sản phẩm phải lớn hơn 0.', 400);
        }
        const entry = { quantity: Math.round(qty) };
        if (it.product_id) entry.product_id = Number(it.product_id);
        if (it.sku) entry.sku = String(it.sku).trim();
        if (!entry.product_id && !entry.sku) {
            throw new AppError('Mỗi sản phẩm phải có product_id hoặc sku.', 400);
        }
        return entry;
    });
};

// GET /api/grocery/products
const getProducts = async (req, res) => {
    const { q, type, common, sort } = req.query || {};
    const products = await supermarketService.getProducts({ q, type, common, sort });
    res.json({ status: 'success', products });
};

// GET /api/grocery/locations/provinces
const getProvinces = async (_req, res) => {
    const provinces = await ghnService.getProvinces();
    res.json({ status: 'success', provinces });
};

// GET /api/grocery/locations/districts?provinceId=...
const getDistricts = async (req, res) => {
    const provinceId = Number(req.query?.provinceId);
    if (!Number.isInteger(provinceId) || provinceId <= 0) {
        throw new AppError('Thiếu hoặc sai provinceId.', 400);
    }
    const districts = await ghnService.getDistricts(provinceId);
    res.json({ status: 'success', districts });
};

// GET /api/grocery/locations/wards?districtId=...
const getWards = async (req, res) => {
    const districtId = Number(req.query?.districtId);
    if (!Number.isInteger(districtId) || districtId <= 0) {
        throw new AppError('Thiếu hoặc sai districtId.', 400);
    }
    const wards = await ghnService.getWards(districtId);
    res.json({ status: 'success', wards });
};

// POST /api/grocery/quote
const quoteOrder = async (req, res) => {
    const {
        items,
        distance_km = 3.5,
        promo_code = '',
        toDistrictId,
        toWardCode,
    } = req.body || {};

    const normalizedItems = normalizeOrderItems(items);
    const quote = await supermarketService.getQuote({
        items: normalizedItems,
        distance_km,
        promo_code,
    });

    const estimatedSubtotal = Number(quote?.estimated_subtotal || 0);
    const discountAmount = Number(quote?.discount_amount || 0);

    let ghnShippingFee = 0;
    let ghnLeadtime = null;
    let shippingSource = 'SUPERMARKET_ESTIMATE';

    if (toDistrictId && toWardCode) {
        const totalWeightGrams = normalizedItems.reduce((sum, it) => sum + it.quantity * 400, 0);
        const ghnFee = await ghnService.calculateShippingFee({
            toDistrictId: Number(toDistrictId),
            toWardCode: String(toWardCode),
            weightGrams: Math.max(500, totalWeightGrams),
            insuranceValue: estimatedSubtotal,
        });
        ghnShippingFee = Number(ghnFee.totalFee || 0);
        ghnLeadtime = ghnFee.leadtime || null;
        shippingSource = 'GHN_STAGING';
    } else {
        ghnShippingFee = Number(quote?.estimated_shipping_fee || 0);
    }

    // Do NOT double-count supermarket estimated_shipping_fee when GHN is selected
    const estimatedTotal = Math.max(0, estimatedSubtotal - discountAmount) + ghnShippingFee;

    res.json({
        status: 'success',
        quote: {
            items: quote?.items || [],
            warnings: quote?.warnings || [],
            promo_code: quote?.promo_code || promo_code || '',
            discount_amount: discountAmount,
            estimated_subtotal: estimatedSubtotal,
            ghn_shipping_fee: ghnShippingFee,
            ghn_leadtime: ghnLeadtime,
            shipping_source: shippingSource,
            estimated_total: estimatedTotal,
            free_ship_threshold: quote?.free_ship_threshold || null,
        },
    });
};

// POST /api/grocery/orders
const createOrder = async (req, res) => {
    await ensureGroceryTablesReady();
    const {
        items,
        recipientName,
        phone,
        shippingAddress,
        toDistrictId,
        toWardCode,
        note = '',
        promoCode = '',
        distanceKm = 3.5,
        ghnShippingFee,
    } = req.body || {};

    const normalizedItems = normalizeOrderItems(items);
    const cleanName = String(recipientName || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanAddress = String(shippingAddress || '').trim();

    if (cleanName.length < 2) {
        throw new AppError('Tên người nhận phải có ít nhất 2 ký tự.', 400);
    }
    if (cleanPhone.length < 8) {
        throw new AppError('Số điện thoại phải có ít nhất 8 ký tự.', 400);
    }
    if (cleanAddress.length < 5) {
        throw new AppError('Địa chỉ giao hàng phải có ít nhất 5 ký tự.', 400);
    }

    const externalOrderCode = generateExternalOrderCode();

    const partnerRes = await supermarketService.createPartnerOrder({
        source: 'NUTRICHEF',
        external_order_code: externalOrderCode,
        recipient_name: cleanName,
        phone: cleanPhone,
        shipping_address: cleanAddress,
        user_email: req.authUser?.email || '',
        distance_km: Number(distanceKm) || 3.5,
        promo_code: String(promoCode || ''),
        note: String(note || ''),
        items: normalizedItems,
    });

    const partnerOrder = partnerRes?.order || {};
    const partnerInvoice = partnerRes?.invoice || {};
    const estSubtotal = Number(partnerOrder.estimated_subtotal || 0);
    const shipFee = ghnShippingFee !== undefined && ghnShippingFee !== null
        ? Number(ghnShippingFee)
        : Number(partnerOrder.estimated_shipping_fee || 0);
    const estTotal = estSubtotal + shipFee;

    const created = await prisma.grocery_order.create({
        data: {
            user_id: req.authUser.user_id,
            external_order_code: partnerOrder.external_order_code || externalOrderCode,
            supermarket_order_id: partnerOrder.order_id ? Number(partnerOrder.order_id) : null,
            invoice_id: partnerOrder.invoice_id || partnerInvoice.invoice_id || null,
            invoice_code: partnerOrder.invoice_code || partnerInvoice.invoice_code || null,
            recipient_name: cleanName,
            phone: cleanPhone,
            shipping_address: cleanAddress,
            to_district_id: toDistrictId ? Number(toDistrictId) : null,
            to_ward_code: toWardCode ? String(toWardCode) : null,
            note: String(note || ''),
            promo_code: String(promoCode || ''),
            distance_km: Number(distanceKm) || 3.5,
            estimated_subtotal: estSubtotal,
            confirmed_subtotal: partnerOrder.confirmed_subtotal !== undefined && partnerOrder.confirmed_subtotal !== null
                ? Number(partnerOrder.confirmed_subtotal)
                : null,
            estimated_shipping_fee: shipFee,
            total_amount: estTotal,
            status: partnerOrder.status || 'PENDING_CHECK',
            items_json: Array.isArray(partnerOrder.items) ? partnerOrder.items : normalizedItems,
            timeline_json: Array.isArray(partnerOrder.timeline) ? partnerOrder.timeline : [],
        },
        include: { shipment: true },
    });

    await prisma.grocery_order_event.create({
        data: {
            grocery_order_id: created.grocery_order_id,
            source: 'NUTRICHEF',
            status: created.status,
            note: `Đã tạo đơn đi chợ hộ ${created.external_order_code} sang Siêu Thị Việt`,
            raw_payload: partnerRes || {},
        },
    });

    res.status(201).json({
        status: 'success',
        order: created,
        invoice: partnerInvoice,
        warnings: partnerRes?.warnings || [],
    });
};

// GET /api/grocery/orders
const listOrders = async (req, res) => {
    await ensureGroceryTablesReady();
    const orders = await prisma.grocery_order.findMany({
        where: { user_id: req.authUser.user_id },
        include: { shipment: true },
        orderBy: { created_at: 'desc' },
        take: 30,
    });

    const syncedOrders = await Promise.all(
        orders.map(async (ord) => {
            if (!['COMPLETED', 'CANCELLED', 'DELIVERY_FAILED'].includes(ord.status)) {
                try {
                    return await syncOrderWithPartners(ord);
                } catch (_) {
                    return ord;
                }
            }
            return ord;
        })
    );

    res.json({ status: 'success', orders: syncedOrders });
};

const syncOrderWithPartners = async (order) => {
    let currentOrder = order;
    let partnerOrder = null;

    if (currentOrder.supermarket_order_id) {
        try {
            partnerOrder = await supermarketService.getPartnerOrder(currentOrder.supermarket_order_id);
        } catch (_) {
            partnerOrder = null;
        }
    }

    if (partnerOrder) {
        const nextStatus = partnerOrder.status || currentOrder.status;
        const confirmedSub = partnerOrder.confirmed_subtotal !== undefined && partnerOrder.confirmed_subtotal !== null
            ? Number(partnerOrder.confirmed_subtotal)
            : Number(currentOrder.confirmed_subtotal ?? currentOrder.estimated_subtotal ?? 0);

        const nextShipFee = currentOrder.shipment
            ? Number(currentOrder.shipment.shipping_fee || currentOrder.estimated_shipping_fee || 0)
            : Number(partnerOrder.actual_shipping_fee ?? currentOrder.estimated_shipping_fee ?? 0);

        const nextTotal = confirmedSub + nextShipFee;

        const updateData = {
            confirmed_subtotal: confirmedSub,
            total_amount: nextTotal,
            timeline_json: Array.isArray(partnerOrder.timeline) ? partnerOrder.timeline : currentOrder.timeline_json,
            updated_at: new Date(),
        };

        // Only overwrite status from partner if we haven't already dispatched via GHN locally
        if (!currentOrder.shipment || ['COMPLETED', 'DELIVERY_FAILED', 'CANCELLED'].includes(nextStatus)) {
            updateData.status = nextStatus;
        }

        if (nextStatus !== currentOrder.status) {
            await prisma.grocery_order_event.create({
                data: {
                    grocery_order_id: currentOrder.grocery_order_id,
                    source: 'SIEUTHIVIET',
                    status: nextStatus,
                    note: `Đồng bộ trạng thái từ Siêu Thị Việt: ${nextStatus}`,
                    raw_payload: partnerOrder,
                },
            });
        }

        currentOrder = await prisma.grocery_order.update({
            where: { grocery_order_id: currentOrder.grocery_order_id },
            data: updateData,
            include: { shipment: true },
        });
    }

    // When Siêu Thị Việt confirms stock (STORE_CONFIRMED) and GHN shipment is not created yet -> create GHN staging order!
    if (
        currentOrder.status === 'STORE_CONFIRMED' &&
        !currentOrder.shipment &&
        currentOrder.to_district_id &&
        currentOrder.to_ward_code
    ) {
        const itemsList = Array.isArray(currentOrder.items_json) ? currentOrder.items_json : [];
        const codAmount = Number(currentOrder.confirmed_subtotal ?? currentOrder.estimated_subtotal ?? 0);
        const totalWeight = Math.max(500, itemsList.reduce((s, it) => s + Number(it.quantity || 1) * 400, 0));

        const ghnCreated = await ghnService.createShippingOrder({
            externalOrderCode: currentOrder.external_order_code,
            recipientName: currentOrder.recipient_name,
            phone: currentOrder.phone,
            shippingAddress: currentOrder.shipping_address,
            toDistrictId: currentOrder.to_district_id,
            toWardCode: currentOrder.to_ward_code,
            items: itemsList,
            codAmount,
            note: currentOrder.note || '',
            weightGrams: totalWeight,
        });

        const shipFee = Number(ghnCreated.totalFee || currentOrder.estimated_shipping_fee || 0);
        const cfg = ghnService.getGhnConfig();

        await prisma.grocery_shipment.create({
            data: {
                grocery_order_id: currentOrder.grocery_order_id,
                carrier_code: 'GHN',
                carrier_name: 'Giao Hàng Nhanh (GHN)',
                ghn_order_code: ghnCreated.orderCode,
                shop_id: cfg.shopId,
                cod_amount: codAmount,
                shipping_fee: shipFee,
                expected_delivery_time: ghnCreated.expectedDeliveryTime,
                ghn_status: 'ready_to_pick',
                raw_payload: ghnCreated.raw || {},
            },
        });

        currentOrder = await prisma.grocery_order.update({
            where: { grocery_order_id: currentOrder.grocery_order_id },
            data: {
                status: 'DISPATCHED_TO_CARRIER',
                actual_shipping_fee: shipFee,
                total_amount: codAmount + shipFee,
                updated_at: new Date(),
            },
            include: { shipment: true },
        });

        await prisma.grocery_order_event.create({
            data: {
                grocery_order_id: currentOrder.grocery_order_id,
                source: 'NUTRICHEF',
                status: 'DISPATCHED_TO_CARRIER',
                note: `Đã tạo vận đơn GHN Staging (${ghnCreated.orderCode})`,
                raw_payload: ghnCreated.raw || {},
            },
        });

        if (currentOrder.supermarket_order_id) {
            try {
                await supermarketService.updatePartnerShipping(currentOrder.supermarket_order_id, {
                    carrier_code: 'GHN',
                    carrier_name: 'Giao Hàng Nhanh (GHN)',
                    tracking_code: ghnCreated.orderCode,
                    actual_shipping_fee: shipFee,
                    status: 'DISPATCHED_TO_CARRIER',
                    note: `Đã tạo vận đơn GHN (${ghnCreated.orderCode})`,
                });
            } catch (_) {
                // Keep local state even if partner sync temporarily fails
            }
        }
    } else if (
        currentOrder.shipment?.ghn_order_code &&
        !['COMPLETED', 'CANCELLED', 'DELIVERY_FAILED'].includes(currentOrder.status)
    ) {
        // Also poll GHN detail for live staging status if webhook hasn't arrived yet
        try {
            const ghnDetail = await ghnService.getOrderDetail(currentOrder.shipment.ghn_order_code);
            const ghnStatus = ghnDetail?.status;
            const mappedStatus = ghnService.mapGhnStatusToOrderStatus(ghnStatus);
            if (ghnStatus && ghnStatus !== currentOrder.shipment.ghn_status) {
                await prisma.grocery_shipment.update({
                    where: { shipment_id: currentOrder.shipment.shipment_id },
                    data: {
                        ghn_status: ghnStatus,
                        raw_payload: ghnDetail,
                        updated_at: new Date(),
                    },
                });
                if (mappedStatus && mappedStatus !== currentOrder.status) {
                    currentOrder = await prisma.grocery_order.update({
                        where: { grocery_order_id: currentOrder.grocery_order_id },
                        data: { status: mappedStatus, updated_at: new Date() },
                        include: { shipment: true },
                    });
                    await prisma.grocery_order_event.create({
                        data: {
                            grocery_order_id: currentOrder.grocery_order_id,
                            source: 'GHN_POLL',
                            status: mappedStatus,
                            note: `Cập nhật từ GHN: ${ghnStatus}`,
                            raw_payload: ghnDetail,
                        },
                    });
                    if (currentOrder.supermarket_order_id) {
                        await supermarketService.updatePartnerShipping(currentOrder.supermarket_order_id, {
                            status: mappedStatus,
                            note: `Cập nhật từ GHN: ${ghnStatus}`,
                        }).catch(() => {});
                    }
                }
            }
        } catch (_) {
            // Non-fatal GHN polling error
        }
    }

    return currentOrder;
};

// GET /api/grocery/orders/:id
const getOrderDetail = async (req, res) => {
    await ensureGroceryTablesReady();
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
        throw new AppError('ID đơn hàng không hợp lệ.', 400);
    }

    const existing = await prisma.grocery_order.findFirst({
        where: {
            grocery_order_id: orderId,
            user_id: req.authUser.user_id,
        },
        include: { shipment: true },
    });

    if (!existing) {
        throw new AppError('Không tìm thấy đơn đi chợ hộ.', 404);
    }

    const syncedOrder = await syncOrderWithPartners(existing);
    const events = await prisma.grocery_order_event.findMany({
        where: { grocery_order_id: syncedOrder.grocery_order_id },
        orderBy: { created_at: 'desc' },
        take: 30,
    });

    res.json({
        status: 'success',
        order: syncedOrder,
        events,
    });
};

// GET /api/grocery/orders/:id/invoice
const getOrderInvoice = async (req, res) => {
    await ensureGroceryTablesReady();
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
        throw new AppError('ID đơn hàng không hợp lệ.', 400);
    }

    const existing = await prisma.grocery_order.findFirst({
        where: {
            grocery_order_id: orderId,
            user_id: req.authUser.user_id,
        },
    });

    if (!existing || !existing.supermarket_order_id) {
        throw new AppError('Không tìm thấy hóa đơn cho đơn hàng này.', 404);
    }

    const invoice = await supermarketService.getPartnerInvoice(existing.supermarket_order_id);
    if (invoice) {
        const ghnFee = Number(existing.actual_shipping_fee ?? existing.estimated_shipping_fee ?? invoice.shipping_fee ?? 0);
        const subtotal = Number(invoice.subtotal ?? existing.confirmed_subtotal ?? existing.estimated_subtotal ?? 0);
        const discount = Number(invoice.discount_amount ?? existing.discount_amount ?? 0);
        if (existing.to_district_id && existing.to_ward_code) {
            invoice.shipping_fee = ghnFee;
            invoice.total_amount = Math.max(0, subtotal - discount) + ghnFee;
        }
    }
    res.json({ status: 'success', invoice });
};

module.exports = {
    getProducts,
    getProvinces,
    getDistricts,
    getWards,
    quoteOrder,
    createOrder,
    listOrders,
    getOrderDetail,
    getOrderInvoice,
};
