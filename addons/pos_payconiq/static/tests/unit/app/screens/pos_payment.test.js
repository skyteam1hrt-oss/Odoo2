import { test, expect, describe } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

const createPaymentLine = (store, order, paymentMethod, data = {}) =>
    store.models["pos.payment"].create({
        amount: 10,
        payment_status: "pending",
        payconiq_id: "azertyuiop",
        payment_method_id: paymentMethod.id,
        pos_order_id: order.id,
        ...data,
    });

describe("pos_payment.js", () => {
    describe("setPaymentStatus", () => {
        test("waiting", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display);
            const paymentlineSticker = createPaymentLine(store, order, sticker);

            // Assert
            paymentlineDisplay.setPaymentStatus("waiting");
            expect(paymentlineDisplay.payment_status).toBe("waiting");

            paymentlineSticker.setPaymentStatus("waiting");
            expect(paymentlineDisplay.payment_status).toBe("waiting");
            expect(paymentlineSticker.payconiqStickerInProgress).toBe(true);
        });

        test("retry & done", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display);
            const paymentlineSticker = createPaymentLine(store, order, sticker);
            const statuses = ["retry", "done"];

            for (const status of statuses) {
                paymentlineDisplay.payment_status = "waitingPaymentExternalQR";
                paymentlineDisplay.qrPaymentData = { some: "data" };

                paymentlineSticker.payment_status = "waitingPaymentExternalQR";
                paymentlineSticker.payconiqStickerInProgress = true;

                // Assert
                paymentlineDisplay.setPaymentStatus(status);
                expect(paymentlineDisplay.payment_status).toBe(status);
                expect(paymentlineDisplay.qrPaymentData).toBe(null);

                paymentlineSticker.setPaymentStatus(status);
                expect(paymentlineSticker.payment_status).toBe(status);
                expect(paymentlineSticker.payconiqStickerInProgress).toBe(false);
            }
        });
    });

    test("handlePaymentResponse", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const paymentlineDisplay = createPaymentLine(store, order, display, {
            payment_status: "waiting",
        });
        const paymentlineSticker = createPaymentLine(store, order, sticker, {
            payment_status: "waiting",
        });

        // Assert
        const result1 = paymentlineDisplay.handlePaymentResponse(true);
        expect(result1).toBe(false);
        expect(paymentlineDisplay.payment_status).toBe("waiting");

        const result2 = paymentlineSticker.handlePaymentResponse(false);
        expect(result2).toBe(false);
        expect(paymentlineSticker.payment_status).toBe("retry");
    });
});
