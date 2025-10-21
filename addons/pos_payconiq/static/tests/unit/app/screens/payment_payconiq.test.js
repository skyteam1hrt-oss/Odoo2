import { test, expect, describe } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

describe("payment_payconiq.js", () => {
    describe("sendPaymentRequest", () => {
        test("sticker already in use", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const createPaymentLine = (pm) =>
                store.models["pos.payment"].create({
                    amount: 10,
                    payment_status: "pending",
                    payment_method_id: sticker.id,
                    pos_order_id: order.id,
                });
            const paymentlineSticker1 = createPaymentLine();
            const paymentlineSticker2 = createPaymentLine();

            paymentlineSticker1.payconiqStickerInProgress = true;
            paymentlineSticker1.payment_status = "waitingScanExternalQR";
            paymentlineSticker1.payconiq_id = "azertyuiop";

            // Execute
            const result = await paymentlineSticker2.payment_qr.sendPaymentRequest(
                paymentlineSticker2
            );

            // Assert
            expect(result).toBe(false);

            expect(paymentlineSticker2.payment_status).toBe("pending");
            expect(paymentlineSticker2.payconiq_id).toBeEmpty();
        });

        test("failed to create payconiq payment", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);

            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const createPaymentLine = (pm) =>
                store.models["pos.payment"].create({
                    amount: -1, // <--- Invalid amount to trigger failure
                    payment_status: "pending",
                    payment_method_id: pm.id,
                    pos_order_id: order.id,
                });
            const paymentlineDisplay = createPaymentLine(display);
            const paymentlineSticker = createPaymentLine(sticker);
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentRequest(paymentline);
                expect(result).toBe(false);

                expect(paymentline.payment_status).toBe("waiting"); // <-- Consequence failure handled by the parent call
                expect(paymentline.payconiq_id).toBeEmpty();
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toBeEmpty();
                } else if (paymentline.id === paymentlineSticker.id) {
                    expect(paymentline.payconiqStickerInProgress).toBe(true);
                }
            }
        });

        test("success to create payconiq payment", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);

            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const createPaymentLine = (pm) =>
                store.models["pos.payment"].create({
                    amount: 10,
                    payment_status: "pending",
                    payment_method_id: pm.id,
                    pos_order_id: order.id,
                });
            const paymentlineDisplay = createPaymentLine(display);
            const paymentlineSticker = createPaymentLine(sticker);
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentRequest(paymentline);
                expect(result).toBe(true);

                expect(paymentline.payment_status).toBe("waitingScanExternalQR");
                expect(paymentline.payconiq_id).toBe("azertyuiop");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/azertyuiop",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                } else if (paymentline.id === paymentlineSticker.id) {
                    expect(paymentline.payconiqStickerInProgress).toBe(true);
                }
            }
        });
    });

    describe("sendPaymentCancel", () => {
        test("payment already initiated by the customer", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const createPaymentLine = (pm) =>
                store.models["pos.payment"].create({
                    amount: 10,
                    payment_status: "waitingPaymentExternalQR",
                    payconiq_id: "azertyuiop",
                    payment_method_id: pm.id,
                    pos_order_id: order.id,
                });
            const paymentlineDisplay = createPaymentLine(display);
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/azertyuiop",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(sticker);
            paymentlineSticker.payconiqStickerInProgress = true;
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentCancel(paymentline);
                expect(result).toBe(false);

                expect(paymentline.payment_status).toBe("waitingPaymentExternalQR");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/azertyuiop",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                } else if (paymentline.id === paymentlineSticker.id) {
                    expect(paymentline.payconiqStickerInProgress).toBe(true);
                }
            }
        });

        test("failed to cancel payconiq payment", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const createPaymentLine = (pm) =>
                store.models["pos.payment"].create({
                    amount: 10,
                    payment_status: "waitingScanExternalQR",
                    payconiq_id: "failed", // <--- Invalid payconiq_id to trigger failure
                    payment_method_id: pm.id,
                    pos_order_id: order.id,
                });
            const paymentlineDisplay = createPaymentLine(display);
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/azertyuiop",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(sticker);
            paymentlineSticker.payconiqStickerInProgress = true;
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentCancel(paymentline);
                expect(result).toBe(true); // Payconiq cancellation errors are not blocking the POS flow

                expect(paymentline.payment_status).toBe("waitingScanExternalQR"); // <-- Consequence failure handled by the parent call
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/azertyuiop",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                } else if (paymentline.id === paymentlineSticker.id) {
                    expect(paymentline.payconiqStickerInProgress).toBe(true);
                }
            }
        });

        test("failed to cancel payconiq payment due to ERR: 422", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const createPaymentLine = (pm) =>
                store.models["pos.payment"].create({
                    amount: 10,
                    payment_status: "waitingScanExternalQR",
                    payconiq_id: "failed_422", // <--- Invalid payconiq_id to trigger failure
                    payment_method_id: pm.id,
                    pos_order_id: order.id,
                });
            const paymentlineDisplay = createPaymentLine(display);
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/azertyuiop",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(sticker);
            paymentlineSticker.payconiqStickerInProgress = true;
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentCancel(paymentline);
                expect(result).toBe(false); // Only payconiq error that blocks the POS flow

                expect(paymentline.payment_status).toBe("waitingScanExternalQR"); // <-- Consequence failure handled by the parent call
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/azertyuiop",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                } else if (paymentline.id === paymentlineSticker.id) {
                    expect(paymentline.payconiqStickerInProgress).toBe(true);
                }
            }
        });
    });
});
