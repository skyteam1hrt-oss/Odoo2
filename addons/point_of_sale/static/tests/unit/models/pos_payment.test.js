import { test, describe, expect } from "@odoo/hoot";
import { getFilledOrder, setupPosEnv } from "../utils";
import { definePosModels } from "../data/generate_model_definitions";

definePosModels();

const createPaymentLine = (store, order, paymentMethod, data = {}) =>
    store.models["pos.payment"].create({
        amount: 10,
        payment_method_id: paymentMethod.id,
        pos_order_id: order.id,
        ...data,
    });

describe("pos.payment", () => {
    describe("setPaymentStatus", () => {
        test("done", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card);
            const paymentline2 = createPaymentLine(store, order, card, {
                payment_status: "pending",
            });
            const paymentline3 = createPaymentLine(store, order, card, {
                payment_status: "pending",
            });

            // Assert
            paymentline1.setPaymentStatus("done");
            expect(paymentline1.payment_status).toBe("done");
            expect(paymentline1.can_be_reversed).toBe(false);
            expect(paymentline1.electronicPaymentInProgress).toBeEmpty();

            // Transform card to terminal payment method
            card.payment_terminal = { supports_reversals: false };
            paymentline2.payment_status = "waiting";
            paymentline2.electronicPaymentInProgress = true;
            paymentline2.setPaymentStatus("done");
            expect(paymentline2.payment_status).toBe("done");
            expect(paymentline2.can_be_reversed).toBe(false);
            expect(paymentline2.electronicPaymentInProgress).toBe(false);

            // Transform card to terminal payment method that supports reversals
            card.payment_terminal = { supports_reversals: true };
            paymentline3.payment_status = "waiting";
            paymentline3.electronicPaymentInProgress = true;
            paymentline3.setPaymentStatus("done");
            expect(paymentline3.payment_status).toBe("done");
            expect(paymentline3.can_be_reversed).toBe(true);
            expect(paymentline3.electronicPaymentInProgress).toBe(false);
        });

        test("reversed", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_terminal = { supports_reversals: true };
            paymentline.payment_status = "reversing";
            paymentline.electronicPaymentInProgress = true;
            paymentline.can_be_reversed = true;
            paymentline.setPaymentStatus("reversed");
            expect(paymentline.payment_status).toBe("reversed");
            expect(paymentline.can_be_reversed).toBe(false);
            expect(paymentline.electronicPaymentInProgress).toBe(false);
        });

        test("retry", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_terminal = true;
            paymentline.payment_status = "waiting";
            paymentline.electronicPaymentInProgress = true;
            paymentline.setPaymentStatus("retry");
            expect(paymentline.payment_status).toBe("retry");
            expect(paymentline.can_be_reversed).toBeEmpty();
            expect(paymentline.electronicPaymentInProgress).toBe(false);
        });

        test("waiting", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_terminal = true;
            paymentline.payment_status = "pending";
            paymentline.electronicPaymentInProgress = false;
            paymentline.setPaymentStatus("waiting");
            expect(paymentline.payment_status).toBe("waiting");
            expect(paymentline.can_be_reversed).toBeEmpty();
            expect(paymentline.electronicPaymentInProgress).toBe(true);
        });

        test("reversing", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_terminal = true;
            paymentline.payment_status = "done";
            paymentline.electronicPaymentInProgress = false;
            paymentline.can_be_reversed = true;
            paymentline.setPaymentStatus("reversing");
            expect(paymentline.payment_status).toBe("reversing");
            expect(paymentline.can_be_reversed).toBe(true);
            expect(paymentline.electronicPaymentInProgress).toBe(true);
        });
    });

    describe("Payment Request", () => {
        test("handlePaymentResponse", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card);
            const paymentline2 = createPaymentLine(store, order, card);

            // Assert
            const result1 = paymentline1.handlePaymentResponse(true);
            expect(result1).toBe(true);
            expect(paymentline1.payment_status).toBe("done");

            const result2 = paymentline2.handlePaymentResponse(false);
            expect(result2).toBe(false);
            expect(paymentline2.payment_status).toBe("retry");
        });

        test("handlePaymentResponseLater", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });
            const paymentline2 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });

            // Assert
            const result1 = paymentline1.handlePaymentResponseLater(true);
            expect(result1).toBe(false);
            expect(paymentline1.payment_status).toBe("waiting");

            const result2 = paymentline2.handlePaymentResponseLater(false);
            expect(result2).toBe(false);
            expect(paymentline2.payment_status).toBe("retry");
        });
    });

    describe("Payment Cancellation", () => {
        test("handlePaymentCancelResponse", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });
            const paymentline2 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });
            const paymentline3 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });

            // Assert
            const result1 = paymentline1.handlePaymentCancelResponse(true);
            expect(result1).toBe(true);
            expect(paymentline1.payment_status).toBe("retry");

            const result2 = paymentline2.handlePaymentCancelResponse(false);
            expect(result2).toBe(false);
            expect(paymentline2.payment_status).toBe("waiting");

            card.payment_terminal = true;
            const result3 = paymentline3.handlePaymentCancelResponse(false);
            expect(result3).toBe(false);
            expect(paymentline3.payment_status).toBe("waitingCard");
        });

        test("handlePaymentCancelResponseLater", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });
            const paymentline2 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });

            // Assert
            const result1 = paymentline1.handlePaymentCancelResponseLater(true);
            expect(result1).toBe(false);
            expect(paymentline1.payment_status).toBe("waiting");

            const result2 = paymentline2.handlePaymentCancelResponseLater(false);
            expect(result2).toBe(false);
            expect(paymentline2.payment_status).toBe("waiting");
        });
    });

    describe("Payment Reversal", () => {
        test("handlePaymentReversalResponse", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
                can_be_reversed: true,
            });
            const paymentline2 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
                can_be_reversed: true,
            });

            // Assert
            const result1 = paymentline1.handlePaymentReversalResponse(true);
            expect(result1).toBe(true);
            expect(paymentline1.amount).toBe(0);
            expect(paymentline1.payment_status).toBe("reversed");
            expect(paymentline1.can_be_reversed).toBe(false);

            const result2 = paymentline2.handlePaymentReversalResponse(false);
            expect(result2).toBe(false);
            expect(paymentline2.amount).toBe(10);
            expect(paymentline2.payment_status).toBe("done");
            expect(paymentline2.can_be_reversed).toBe(false);
        });

        test("handlePaymentReversalResponseLater", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });
            const paymentline2 = createPaymentLine(store, order, card, {
                payment_status: "waiting",
            });
            for (const pl of [paymentline1, paymentline2]) {
                pl.can_be_reversed = true;
            }

            // Assert
            const result1 = paymentline1.handlePaymentReversalResponseLater(true);
            expect(result1).toBe(false);
            expect(paymentline1.payment_status).toBe("waiting");
            expect(paymentline1.can_be_reversed).toBe(true);

            const result2 = paymentline2.handlePaymentReversalResponseLater(false);
            expect(result2).toBe(false);
            expect(paymentline2.payment_status).toBe("waiting");
            expect(paymentline2.can_be_reversed).toBe(true);
        });
    });

    describe("QR Customer Display", () => {
        test("sendQRToCustomerDisplay", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card, {
                payment_status: "waitingScanExternalQR",
            });

            // Assert
            paymentline.sendQRToCustomerDisplay();
            expect(paymentline.qrPaymentData).toBeEmpty();

            paymentline.sendQRToCustomerDisplay("azerty");
            expect(paymentline.qrPaymentData).toEqual({
                qrCode: "azerty",
                name: "Card",
                amount: "$\u00a010.00",
            });
        });

        test("closeQRCustomerDisplay", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card, {
                payment_status: "done",
            });

            // Assert
            paymentline.qrPaymentData = {
                qrCode: "azerty",
                name: "Card",
                amount: "$\u00a010.00",
            };
            paymentline.closeQRCustomerDisplay();
            expect(paymentline.qrPaymentData).toBeEmpty();
        });
    });
});
