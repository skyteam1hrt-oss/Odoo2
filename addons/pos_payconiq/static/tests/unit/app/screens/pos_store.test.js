import { test, expect, describe } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

describe("pos_store.js", () => {
    test("qrPaymentInProgress", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order1 = await getFilledOrder(store);
        const order2 = await getFilledOrder(store);
        const sticker1 = store.models["pos.payment.method"].get(5);
        const sticker2 = store.models["pos.payment.method"].get(6);

        // Create paymentline
        const createPaymentLine = (order, sticker) =>
            store.models["pos.payment"].create({
                amount: 10,
                payment_status: "pending",
                payconiq_id: "azertyuiop",
                payment_method_id: sticker.id,
                pos_order_id: order.id,
            });
        const paymentlineSticker1 = createPaymentLine(order1, sticker1);
        createPaymentLine(order1, sticker2);
        const paymentlineSticker2 = createPaymentLine(order2, sticker2);
        createPaymentLine(order2, sticker1);

        paymentlineSticker1.payconiqStickerInProgress = false;
        paymentlineSticker1.payment_status = "retry";

        paymentlineSticker2.payconiqStickerInProgress = true;
        paymentlineSticker2.payment_status = "waitingScanExternalQR";

        // Execute
        const sticker1Result = store.qrPaymentInProgress(sticker1.id);
        const sticker2Result = store.qrPaymentInProgress(sticker2.id);

        // Assert
        expect(sticker1Result).toBe(false);
        expect(sticker2Result).toBe(true);
    });
});
