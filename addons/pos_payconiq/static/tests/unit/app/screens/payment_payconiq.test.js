import { test, expect, describe, destroy } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";
import { click } from "@odoo/hoot-dom";
import { animationFrame } from "@odoo/hoot-mock";
import { ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";

definePosModels();

const createPaymentLine = (store, order, paymentMethod, data) => {
    const payload = {
        amount: 10,
        payment_status: "pending",
        payment_method_id: paymentMethod.id,
        pos_order_id: order.id,
        ...data,
    };
    return store.models["pos.payment"].create(payload);
};

describe("payment_payconiq.js", () => {
    describe("sendPaymentRequest", () => {
        test("sticker already in use", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineSticker1 = createPaymentLine(store, order, sticker, {
                payconiq_id: "payconiq_1",
                payment_status: "waitingScanExternalQR",
            });
            paymentlineSticker1.payconiqStickerInProgress = true;
            const paymentlineSticker2 = createPaymentLine(store, order, sticker);

            // Execute
            const result = await paymentlineSticker2.payment_qr.sendPaymentRequest(
                paymentlineSticker2.uuid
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
            const paymentlineDisplay = createPaymentLine(store, order, display, { amount: -1 });
            const paymentlineSticker = createPaymentLine(store, order, sticker, { amount: -1 });
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentRequest(paymentline.uuid);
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
            const paymentlineDisplay = createPaymentLine(store, order, display);
            const paymentlineSticker = createPaymentLine(store, order, sticker);
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentRequest(paymentline.uuid);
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
        describe("payment already initiated by the customer", () => {
            const activateMountingDialogs = async (env) => {
                const dialog = await mountWithCleanup(ConfirmationDialog, {
                    env,
                    props: {
                        title: "Title",
                        body: "Body",
                        confirm: () => false,
                        cancel: () => true,
                        dismiss: () => false,
                        close: () => {},
                    },
                });
                destroy(dialog);
                await animationFrame();
            };

            test("abort cancellation (OK)", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);
                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);

                // Create paymentlines
                const paymentlineDisplay = createPaymentLine(store, order, display, {
                    payconiq_id: "payconiq_1",
                    payment_status: "waitingPaymentExternalQR",
                });
                paymentlineDisplay.qrPaymentData = {
                    qrCode: "https://example.com/qrcode/payconiq_1",
                    name: paymentlineDisplay.payment_method_id.name,
                    amount: "$\u00a010.00",
                };
                const paymentlineSticker = createPaymentLine(store, order, sticker, {
                    payconiq_id: "payconiq_2",
                    payment_status: "waitingPaymentExternalQR",
                });
                paymentlineSticker.payconiqStickerInProgress = true;
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                await activateMountingDialogs(store.env);
                for (const paymentline of paymentlines) {
                    const promiseResult = paymentline.payment_qr.sendPaymentCancel(
                        order,
                        paymentline.uuid
                    );

                    // Click on 'OK' button
                    await animationFrame();
                    await click(".modal-footer .btn-primary");

                    const result = await promiseResult;
                    expect(result).toBe(false);

                    // The parent call manages state updates --> nothing changes here
                    expect(paymentline.payment_status).toBe("waitingPaymentExternalQR");
                    if (paymentline.id === paymentlineDisplay.id) {
                        expect(paymentline.qrPaymentData).toEqual({
                            qrCode: "https://example.com/qrcode/payconiq_1",
                            name: paymentline.payment_method_id.name,
                            amount: "$\u00a010.00",
                        });
                    } else if (paymentline.id === paymentlineSticker.id) {
                        expect(paymentline.payconiqStickerInProgress).toBe(true);
                    }
                }
            });

            test("Force cancel", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);
                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);

                // Create paymentlines
                const paymentlineDisplay = createPaymentLine(store, order, display, {
                    payconiq_id: "payconiq_1",
                    payment_status: "waitingPaymentExternalQR",
                });
                paymentlineDisplay.qrPaymentData = {
                    qrCode: "https://example.com/qrcode/payconiq_1",
                    name: paymentlineDisplay.payment_method_id.name,
                    amount: "$\u00a010.00",
                };
                const paymentlineSticker = createPaymentLine(store, order, sticker, {
                    payconiq_id: "payconiq_2",
                    payment_status: "waitingPaymentExternalQR",
                });
                paymentlineSticker.payconiqStickerInProgress = true;
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                await activateMountingDialogs(store.env);
                for (const paymentline of paymentlines) {
                    const promiseResult = paymentline.payment_qr.sendPaymentCancel(
                        order,
                        paymentline.uuid
                    );

                    // Click on 'Force cancel' button
                    await animationFrame();
                    await click(".modal-footer .btn-secondary");

                    const result = await promiseResult;
                    expect(result).toBe(true);

                    // The parent call manages state updates --> nothing changes here
                    expect(paymentline.payment_status).toBe("waitingPaymentExternalQR");
                    if (paymentline.id === paymentlineDisplay.id) {
                        expect(paymentline.qrPaymentData).toEqual({
                            qrCode: "https://example.com/qrcode/payconiq_1",
                            name: paymentline.payment_method_id.name,
                            amount: "$\u00a010.00",
                        });
                    } else if (paymentline.id === paymentlineSticker.id) {
                        expect(paymentline.payconiqStickerInProgress).toBe(true);
                    }
                }
            });
        });

        test("failed to cancel payconiq payment", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display, {
                payconiq_id: "failed",
                payment_status: "waitingScanExternalQR",
            });
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/failed",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(store, order, sticker, {
                payconiq_id: "failed",
                payment_status: "waitingScanExternalQR",
            });
            paymentlineSticker.payconiqStickerInProgress = true;
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentCancel(
                    order,
                    paymentline.uuid
                );
                expect(result).toBe(true); // Payconiq cancellation errors are not blocking the POS flow

                // The parent call manages state updates --> nothing changes here
                expect(paymentline.payment_status).toBe("waitingScanExternalQR");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/failed",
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
            const paymentlineDisplay = createPaymentLine(store, order, display, {
                payconiq_id: "failed_422",
                payment_status: "waitingScanExternalQR",
            });
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/failed_422",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(store, order, sticker, {
                payconiq_id: "failed_422",
                payment_status: "waitingScanExternalQR",
            });
            paymentlineSticker.payconiqStickerInProgress = true;
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentCancel(
                    order,
                    paymentline.uuid
                );
                expect(result).toBe(false); // This is the only exception where we block the POS flow

                // The parent call manages state updates --> nothing changes here
                expect(paymentline.payment_status).toBe("waitingScanExternalQR");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/failed_422",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                } else if (paymentline.id === paymentlineSticker.id) {
                    expect(paymentline.payconiqStickerInProgress).toBe(true);
                }
            }
        });

        test("success to cancel payconiq payment", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display, {
                payconiq_id: "payconiq_1",
                payment_status: "waitingScanExternalQR",
            });
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/payconiq_1",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(store, order, sticker, {
                payconiq_id: "payconiq_2",
                payment_status: "waitingScanExternalQR",
            });
            paymentlineSticker.payconiqStickerInProgress = true;
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            for (const paymentline of paymentlines) {
                const result = await paymentline.payment_qr.sendPaymentCancel(
                    order,
                    paymentline.uuid
                );
                expect(result).toBe(true);

                // The parent call manages state updates --> nothing changes here
                expect(paymentline.payment_status).toBe("waitingScanExternalQR");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/payconiq_1",
                        name: paymentlineDisplay.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                } else if (paymentline.id === paymentlineSticker.id) {
                    expect(paymentline.payconiqStickerInProgress).toBe(true);
                }
            }
        });
    });
});
