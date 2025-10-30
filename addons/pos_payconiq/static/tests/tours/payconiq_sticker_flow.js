import * as ProductScreen from "@point_of_sale/../tests/pos/tours/utils/product_screen_util";
import * as PaymentScreen from "@point_of_sale/../tests/pos/tours/utils/payment_screen_util";
import * as Chrome from "@point_of_sale/../tests/pos/tours/utils/chrome_util";
import * as Dialog from "@point_of_sale/../tests/generic_helpers/dialog_util";
import * as Payconiq from "./utils/payconiq_utils.js";
import * as FeedbackScreen from "@point_of_sale/../tests/pos/tours/utils/feedback_screen_util";
import { registry } from "@web/core/registry";

const productScreenFlow = () =>
    [ProductScreen.addOrderline("Desk Pad", "1", "10"), ProductScreen.clickPayButton()].flat();

const initFlow = () =>
    [
        productScreenFlow(),
        PaymentScreen.clickPaymentMethod("Payconiq - Sticker 1"),
        Payconiq.waitingScanExternalQRPaymentline(),
    ].flat();

const endFlow = () =>
    [
        Payconiq.donePaymentline(),
        PaymentScreen.clickValidate(),
        FeedbackScreen.isShown(),
        FeedbackScreen.clickNextOrder(),
    ].flat();

const retryFlow = () =>
    [
        Payconiq.retryPaymentline(),
        Payconiq.clickSendPayment(),
        Payconiq.waitingScanExternalQRPaymentline(),
        Payconiq.mockCallbackPayconic("SUCCEEDED"),
    ].flat();

registry.category("web_tour.tours").add("payconiq_sticker_flow", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),

            // Success webhook
            initFlow(),
            Payconiq.mockCallbackPayconic("IDENTIFIED"),
            Payconiq.waitingPaymentExternalQRPaymentline(),
            Payconiq.mockCallbackPayconic("SUCCEEDED"),
            endFlow(),

            // Success webhook multiple stickers (002, 003)
            productScreenFlow(),
            Payconiq.clickPaymentMethodEditAmount("Payconiq - Sticker 1", "2.00", false),
            Payconiq.retryPaymentline(),
            Payconiq.clickPaymentMethodEditAmount("Payconiq - Sticker 2", "8.00", false),
            Payconiq.retryPaymentline(),
            Payconiq.clickNewOrder(),
            productScreenFlow(),
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 2"),
            Payconiq.waitingScanExternalQRPaymentline(),
            Payconiq.clickOrder("002"),
            PaymentScreen.clickPaymentline("Payconiq - Sticker 2", "8.00"),
            Payconiq.retryPaymentline(),
            Payconiq.clickSendPayment(),
            Dialog.confirm(), // <-- Cannot send a second payment with the same sticker
            Payconiq.retryPaymentline(),
            Payconiq.mockCallbackPayconic("SUCCEEDED", 1), // Sticker 2 - Order 003
            PaymentScreen.clickPaymentline("Payconiq - Sticker 2", "8.00"),
            Payconiq.retryPaymentline(),
            Payconiq.clickSendPayment(),
            Payconiq.waitingScanExternalQRPaymentline(),
            PaymentScreen.clickPaymentline("Payconiq - Sticker 1", "2.00"),
            Payconiq.retryPaymentline(),
            Payconiq.clickSendPayment(),
            Payconiq.waitingScanExternalQRPaymentline(),
            Payconiq.mockCallbackPayconic("SUCCEEDED", 3), // Sticker 1 - Order 002
            Payconiq.mockCallbackPayconic("SUCCEEDED", 2), // Sticker 2 - Order 002
            PaymentScreen.clickValidate(),
            FeedbackScreen.isShown(),
            Payconiq.clickOrder("003"),
            PaymentScreen.clickValidate(),
            FeedbackScreen.isShown(),
            FeedbackScreen.clickNextOrder(),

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
