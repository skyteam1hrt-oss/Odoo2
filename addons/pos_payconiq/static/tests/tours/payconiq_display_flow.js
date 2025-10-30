import * as ProductScreen from "@point_of_sale/../tests/pos/tours/utils/product_screen_util";
import * as PaymentScreen from "@point_of_sale/../tests/pos/tours/utils/payment_screen_util";
import * as Chrome from "@point_of_sale/../tests/pos/tours/utils/chrome_util";
import * as Dialog from "@point_of_sale/../tests/generic_helpers/dialog_util";
import * as Payconiq from "./utils/payconiq_utils.js";
import * as FeedbackScreen from "@point_of_sale/../tests/pos/tours/utils/feedback_screen_util";
import { registry } from "@web/core/registry";

const initFlow = () =>
    [
        ProductScreen.addOrderline("Desk Pad", "1", "10"),
        ProductScreen.clickPayButton(),
        PaymentScreen.clickPaymentMethod("Payconiq - Display"),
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

registry.category("web_tour.tours").add("payconiq_display_flow", {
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

            // Multiple display payments
            ProductScreen.addOrderline("Desk Pad", "1", "10"),
            ProductScreen.clickPayButton(),
            Payconiq.clickPaymentMethodEditAmount("Payconiq - Display", "2.00"),
            Payconiq.waitingScanExternalQRPaymentline(),
            Payconiq.clickPaymentMethodEditAmount("Payconiq - Display", "8.00"),
            Payconiq.waitingScanExternalQRPaymentline(),
            Payconiq.mockCallbackPayconic("SUCCEEDED", 2),
            PaymentScreen.clickPaymentline("Payconiq - Display", "2.00"),
            Payconiq.donePaymentline(),
            Payconiq.mockCallbackPayconic("SUCCEEDED", 1),
            PaymentScreen.clickPaymentline("Payconiq - Display", "8.00"),
            Payconiq.donePaymentline(),
            endFlow(),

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
