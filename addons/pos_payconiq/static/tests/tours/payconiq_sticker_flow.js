import * as ProductScreen from "@point_of_sale/../tests/pos/tours/utils/product_screen_util";
import * as PaymentScreen from "@point_of_sale/../tests/pos/tours/utils/payment_screen_util";
import * as Chrome from "@point_of_sale/../tests/pos/tours/utils/chrome_util";
import * as Dialog from "@point_of_sale/../tests/generic_helpers/dialog_util";
import * as Payconiq from "./utils/payconiq_utils.js";
import * as ReceiptScreen from "@point_of_sale/../tests/pos/tours/utils/receipt_screen_util";
import { registry } from "@web/core/registry";

const productScreenFlow = () =>
    [ProductScreen.addOrderline("Desk Pad", "1", "10"), ProductScreen.clickPayButton()].flat();

const initFlow = () =>
    [
        productScreenFlow(),
        PaymentScreen.clickPaymentMethod("Payconiq - Sticker 1"),
        Payconiq.isPaymentLineWaitingExternalQR(),
    ].flat();

const endFlow = () =>
    [
        Payconiq.isPaymentLineDone(),
        PaymentScreen.clickValidate(),
        ReceiptScreen.isShown(),
        ReceiptScreen.clickNextOrder(),
    ].flat();

const retryFlow = () =>
    [
        Payconiq.isPaymentLineRetry(),
        Payconiq.clickSendPayment(),
        Payconiq.isPaymentLineWaitingExternalQR(),
        Payconiq.mockCallbackPayconic("SUCCEEDED"),
    ].flat();

registry.category("web_tour.tours").add("payconiq_sticker_flow", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),

            // Success webhook
            // initFlow(),
            // Payconiq.mockCallbackPayconic("IDENTIFIED"),
            // Payconiq.isPaymentLineWaitingExternalQR(),
            // Payconiq.mockCallbackPayconic("SUCCEEDED"),
            // endFlow(),

            // Success webhook multiple stickers (001, 002)
            productScreenFlow(),
            Payconiq.clickPaymentMethodEditAmount("Payconiq - Sticker 1", "2.00", false),
            Payconiq.clickPaymentMethodEditAmount("Payconiq - Sticker 2", "8.00", false),
            Payconiq.clickNewOrder(),
            productScreenFlow(),
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 2"),
            Payconiq.isPaymentLineWaitingExternalQR(),
            Payconiq.clickOrder("001"),
            PaymentScreen.clickPaymentline("Payconiq - Sticker 2", "8.00"),
            Payconiq.clickSendPayment(),
            Dialog.confirm(), // <-- Cannot send a second payment with the same sticker
            Payconiq.mockCallbackPayconic("SUCCEEDED", 1), // Sticker 2 - Order 002
            PaymentScreen.clickPaymentline("Payconiq - Sticker 2", "8.00"),
            Payconiq.clickSendPayment(),
            PaymentScreen.clickPaymentline("Payconiq - Sticker 1", "2.00"),
            Payconiq.clickSendPayment(),
            Payconiq.mockCallbackPayconic("SUCCEEDED", 3), // Sticker 1 - Order 001
            Payconiq.mockCallbackPayconic("SUCCEEDED", 2), // Sticker 2 - Order 001
            PaymentScreen.clickValidate(),
            ReceiptScreen.isShown(),
            Payconiq.clickOrder("002"),
            PaymentScreen.clickValidate(),
            ReceiptScreen.isShown(),
            ReceiptScreen.clickNextOrder(),

            // Failed webhook and retry
            initFlow(),
            Payconiq.mockCallbackPayconic("FAILED"),
            retryFlow(),
            endFlow(),

            // Expired webhook and retry
            initFlow(),
            Payconiq.mockCallbackPayconic("EXPIRED"),
            retryFlow(),
            endFlow(),

            // Cancel webhook and retry
            initFlow(),
            Payconiq.mockCallbackPayconic("IDENTIFIED"),
            Payconiq.clickCancelPayment(),
            Dialog.confirm(), // <-- Cannot cancel payment manually if IDENTIFIED
            Payconiq.mockCallbackPayconic("CANCELLED"),
            retryFlow(),
            endFlow(),

            // Click cancel and retry
            initFlow(),
            Payconiq.clickCancelPayment(),
            retryFlow(),
            endFlow(),

            // Force done payment
            initFlow(),
            Payconiq.clickForceDonePayment(),
            endFlow(),
        ].flat(),
});
