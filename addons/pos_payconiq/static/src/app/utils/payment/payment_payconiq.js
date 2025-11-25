import { _t } from "@web/core/l10n/translation";
import { PaymentInterface } from "@point_of_sale/app/utils/payment/payment_interface";
import { registry } from "@web/core/registry";
import { AlertDialog, ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";

export class PaymentPayconiq extends PaymentInterface {
    setup() {
        super.setup(...arguments);
        this.handle_payment_response_later = true;
        this.supports_refunds = false;
    }

    async sendPaymentRequest(uuid) {
        const line = this.pos.getOrder().getPaymentlineByUuid(uuid);
        if (this.pos.qrPaymentInProgress(line.payment_method_id.id)) {
            this.dialog.add(AlertDialog, {
                title: _t("Oh Snap!"),
                body: _t("This sticker is already in use for another payment."),
            });
            return false;
        }

        try {
            line.setPaymentStatus("waiting");

            const description = `Payment at ${this.pos.company.name}\nPOS ${this.pos.config.name}`;
            const result = await this.orm.call(
                "pos.payment.method",
                "create_payconiq_payment",
                [line.payment_method_id.id],
                {
                    paymentUuid: line.uuid,
                    amount: line.amount,
                    currency: this.pos.currency.name,
                    posId: this.pos.config.id,
                    shopName: this.pos.config.name,
                    paymentMethodId: line.payment_method_id.id,
                    description: description,
                    is_sticker: line.payment_method_id.payconiq_usage === "sticker",
                }
            );

            if (!result) {
                this.notification.add(_t("Failed to create payment"), { type: "danger" });
                return false;
            }

            line.setPaymentStatus("waitingScanExternalQR");
            line.payconiq_id = result.payconiq_id;

            if (line.payment_method_id.payconiq_usage === "display") {
                line.sendQRToCustomerDisplay(result.qr_code);
            }

            return true;
        } catch (error) {
            const title = _t("Failed to create payment.");
            const message =
                error.data?.message || _t("An error occurred while creating the payment.");
            this.notification.add(message, { type: "danger", title, sticky: true });
            return false;
        }
    }

    async sendPaymentCancel(order, uuid) {
        const line = order.getPaymentlineByUuid(uuid);

        // Payment already initiated
        if (line.payment_status === "waitingPaymentExternalQR") {
            return new Promise((resolve) => {
                this.dialog.add(ConfirmationDialog, {
                    title: _t("Oh Snap!"),
                    body: _t(
                        "The customer is currently completing the payment and it cannot be cancelled right now.\nIf you need to cancel, please ask the customer to do so on their device."
                    ),
                    confirmLabel: _t("Ok"),
                    confirm: () => resolve(false),
                    cancelLabel: _t("Force Cancel"),
                    cancel: () => resolve(true),
                    dismiss: () => resolve(false),
                });
            });
        }

        // Payment not yet initiated
        try {
            const cancelled = await this.orm.call(
                "pos.payment.method",
                "cancel_payconiq_payment",
                [line.payment_method_id.id],
                {
                    payconiq_id: line.payconiq_id,
                }
            );
            if (!cancelled) {
                this.notification.add(_t("Failed to cancel payment"), { type: "danger" });
            }
        } catch (error) {
            const title = _t("Failed to cancel payment.");
            const message =
                error.data?.message || _t("An error occurred while cancelling the payment.");
            this.notification.add(message, { type: "danger", title, sticky: true });

            // Only block the Payconiq error: 422 - PAYMENT_NOT_PENDING
            if (message.includes("ERR: 422 -")) {
                return false;
            }
        }
        return true;
    }
}

registry.category("qr_payment_interfaces").add("payconiq", PaymentPayconiq);
