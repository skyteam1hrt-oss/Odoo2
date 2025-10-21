import { test, expect, describe } from "@odoo/hoot";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";

definePosModels();

describe("payment_screen.js", () => {
    describe("_getErrorMessage", () => {
        test("EXPIRED", async () => {
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });

            const actual = paymentScreen._getErrorMessage("EXPIRED");
            expect(actual).toBe("Payment expired");
        });

        test("CANCELLED", async () => {
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });

            const actual = paymentScreen._getErrorMessage("CANCELLED");
            expect(actual).toBe("Payment cancelled");
        });

        test("OTHER", async () => {
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });

            const actual = paymentScreen._getErrorMessage("AUTHORIZATION_FAILED");
            expect(actual).toBe("Payment failed");
        });
    });

    describe("_onPayconiqSync", () => {
        describe("IDENTIFIED", () => {
            test("waitingScanExternalQR --> next payment status", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);

                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);
                const paymentScreen = await mountWithCleanup(PaymentScreen, {
                    props: { orderUuid: order.uuid },
                });

                // Create paymentlines
                const commonVals = {
                    pos_order_id: order.id,
                    amount: 10,
                    payment_status: "waitingScanExternalQR",
                    payconiq_id: "azertyuiop",
                };
                const paymentlineDisplay = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: display.id,
                });
                const paymentlineSticker = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: sticker.id,
                });
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                paymentlines.forEach(async (paymentline) => {
                    await paymentScreen._onPayconiqSync({
                        status: "IDENTIFIED",
                        uuid: paymentline.uuid,
                    });

                    expect(paymentline.payment_status).toBe("waitingPaymentExternalQR");
                });
            });

            test("!waitingScanExternalQR --> payment status does not change", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);

                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);
                const paymentScreen = await mountWithCleanup(PaymentScreen, {
                    props: { orderUuid: order.uuid },
                });

                // Create paymentlines
                const commonVals = {
                    pos_order_id: order.id,
                    amount: 10,
                    payment_status: "done",
                    payconiq_id: "azertyuiop",
                };
                const paymentlineDisplay = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: display.id,
                });
                const paymentlineSticker = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: sticker.id,
                });
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                paymentlines.forEach(async (paymentline) => {
                    await paymentScreen._onPayconiqSync({
                        status: "IDENTIFIED",
                        uuid: paymentline.uuid,
                    });

                    expect(paymentline.payment_status).toBe("done");
                });
            });
        });

        describe("SUCCEEDED", () => {
            test("payment already done --> nothing changes", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);

                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);
                const paymentScreen = await mountWithCleanup(PaymentScreen, {
                    props: { orderUuid: order.uuid },
                });

                // Create paymentlines
                const commonVals = {
                    pos_order_id: order.id,
                    amount: 10,
                    payment_status: "done",
                    payconiq_id: "azertyuiop",
                };
                const paymentlineDisplay = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: display.id,
                });
                const paymentlineSticker = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: sticker.id,
                });
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                paymentlines.forEach(async (paymentline) => {
                    await paymentScreen._onPayconiqSync({
                        status: "SUCCEEDED",
                        uuid: paymentline.uuid,
                    });

                    expect(paymentline.payment_status).toBe("done");
                    expect(paymentScreen.currentOrder.state).toBe("draft"); // <--- Not this function responsibility
                });
            });

            test("set done and autovalidate order", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);

                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);
                const paymentScreen = await mountWithCleanup(PaymentScreen, {
                    props: { orderUuid: order.uuid },
                });

                // Create paymentlines
                const commonVals = {
                    pos_order_id: order.id,
                    payment_status: "waitingPaymentExternalQR",
                    payconiq_id: "azertyuiop",
                };
                const paymentlineDisplay = store.models["pos.payment"].create({
                    ...commonVals,
                    amount: 2,
                    payment_method_id: display.id,
                });
                const paymentlineSticker = store.models["pos.payment"].create({
                    ...commonVals,
                    amount: order.amount_total - paymentlineDisplay.amount,
                    payment_method_id: sticker.id,
                });
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                for (let index = 0; index < paymentlines.length; index++) {
                    const paymentline = paymentlines[index];
                    const isLast = index === paymentlines.length - 1;

                    await paymentScreen._onPayconiqSync({
                        status: "SUCCEEDED",
                        uuid: paymentline.uuid,
                    });

                    expect(paymentline.payment_status).toBe("done");
                    await new Promise((resolve) => setTimeout(resolve, 200)); // Wait for the validate order (async)
                    expect(paymentScreen.currentOrder.state).toBe(isLast ? "paid" : "draft"); // <--- Autovalidate called
                }
            });
        });

        describe("FAILED", () => {
            test("not in a rollback state --> nothing changes", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);

                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);
                const paymentScreen = await mountWithCleanup(PaymentScreen, {
                    props: { orderUuid: order.uuid },
                });

                // Create paymentlines
                const commonVals = {
                    pos_order_id: order.id,
                    amount: 10,
                    payment_status: "done",
                    payconiq_id: "azertyuiop",
                };
                const paymentlineDisplay = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: display.id,
                });
                const paymentlineSticker = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: sticker.id,
                });
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                paymentlines.forEach(async (paymentline) => {
                    await paymentScreen._onPayconiqSync({
                        status: "FAILED",
                        uuid: paymentline.uuid,
                    });

                    expect(paymentline.payment_status).toBe("done");
                });
            });

            test("waitingPaymentExternalQR", async () => {
                // Setup pos
                const store = await setupPosEnv();
                const order = await getFilledOrder(store);

                const display = store.models["pos.payment.method"].get(4);
                const sticker = store.models["pos.payment.method"].get(5);
                const paymentScreen = await mountWithCleanup(PaymentScreen, {
                    props: { orderUuid: order.uuid },
                });

                // Create paymentlines
                const commonVals = {
                    pos_order_id: order.id,
                    amount: 10,
                    payment_status: "waitingPaymentExternalQR",
                    payconiq_id: "azertyuiop",
                };
                const paymentlineDisplay = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: display.id,
                });
                const paymentlineSticker = store.models["pos.payment"].create({
                    ...commonVals,
                    payment_method_id: sticker.id,
                });
                const paymentlines = [paymentlineDisplay, paymentlineSticker];

                // Execute
                paymentlines.forEach(async (paymentline) => {
                    await paymentScreen._onPayconiqSync({
                        status: "FAILED",
                        uuid: paymentline.uuid,
                    });

                    expect(paymentline.payment_status).toBe("retry");
                });
            });
        });
    });
});
