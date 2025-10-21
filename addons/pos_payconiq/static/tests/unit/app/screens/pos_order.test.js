import { test, expect, describe } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

describe("pos_order.js", () => {
    test("qrPaymentInProgress", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const sticker1 = store.models["pos.payment.method"].get(5);
        const sticker2 = store.models["pos.payment.method"].get(6);

        // Create paymentline
        const createPaymentLine = (sticker) =>
            store.models["pos.payment"].create({
                amount: 10,
                payment_status: "pending",
                payconiq_id: "azertyuiop",
                payment_method_id: sticker.id,
                pos_order_id: order.id,
            });
        const paymentlineSticker1 = createPaymentLine(sticker1);
        createPaymentLine(sticker1);
        const paymentlineSticker2 = createPaymentLine(sticker2);
        createPaymentLine(sticker2);

        paymentlineSticker1.payconiqStickerInProgress = false;
        paymentlineSticker1.payment_status = "retry";

        paymentlineSticker2.payconiqStickerInProgress = true;
        paymentlineSticker2.payment_status = "waitingScanExternalQR";

        // Execute
        const sticker1Result = order.qrPaymentInProgress(sticker1.id);
        const sticker2Result = order.qrPaymentInProgress(sticker2.id);

        // Assert
        expect(sticker1Result).toBe(false);
        expect(sticker2Result).toBe(true);
    });
});
