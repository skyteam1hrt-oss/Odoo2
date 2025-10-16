/**
 * Implement this interface to support a new payment method in the POS:
 *
 * import { PaymentQRInterface } from "@point_of_sale/app/utils/payment/payment_qr_interface";
 * class MyPayment extends PaymentQRInterface {}
 *
 * To connect the interface to the right payment methods register it:
 *
 * import { registry } from "@web/core/registry";
 * registry.category("qr_payment_interfaces").add("my_payment", MyPayment);
 *
 * my_payment is the technical name of the added selection in
 * use_payment_qr.
 *
 * If necessary new fields can be loaded on any model:
 * by overriding the loader_params of the models in the back end
 * in the `pos.session` model
 */
export class PaymentQRInterface {
    constructor(pos, payment_method_id) {
        this.setup(pos, payment_method_id);
    }

    setup(pos, payment_method_id) {
        this.pos = pos;
        this.notification = pos.notification;
        this.orm = pos.data.orm;
        this.dialog = pos.dialog;
        this.payment_method_id = payment_method_id;
        this.supports_reversals = false;
        this.handle_payment_response_later = true;
        this.handle_payment_cancel_response_later = false;
        this.handle_payment_reversal_response_later = false;
    }

    async sendPaymentRequest(line) {}
    async sendPaymentCancel(line) {}
    async sendPaymentReversal(line) {}
}
