import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";
import { patch } from "@web/core/utils/patch";
import { _t } from "@web/core/l10n/translation";

patch(PaymentScreen.prototype, {
    async setup() {
        await super.setup(...arguments);
        this.orm = this.env.services.orm;
        this.bus_service = this.env.services.bus_service;

        if (!this.pos._hasPayconiqBusHandler) {
            this.bus_service.subscribe("pos_sync_payconiq", this._onPayconiqSync.bind(this));
            this.pos._hasPayconiqBusHandler = true;
        }
    },

    _onPayconiqSync({ status, uuid }) {
        const getLine = () => this.pos.models["pos.payment"].find((line) => line.uuid === uuid);

        // Identified
        if (status === "IDENTIFIED") {
            const line = getLine();
            if (line && line.payment_status === "waitingScanExternalQR") {
                line.setPaymentStatus("waitingPaymentExternalQR");
            }
        }

        // Success
        else if (status === "SUCCEEDED") {
            const line = getLine();
            if (line) {
                if (line.payment_status === "done") {
                    const amount = this.env.utils.formatCurrency(
                        line.getAmount(),
                        this.pos.currency.id
                    );
                    this.notification.add(_t("Payment received: %s", amount), {
                        type: "success",
                    });
                } else {
                    line.setPaymentStatus("done");
                    this.autoValidateOrder(line.pos_order_id, false);
                }
            }
        }

        // Failed or Expired or Cancelled
        else if (["AUTHORIZATION_FAILED", "FAILED", "EXPIRED", "CANCELLED"].includes(status)) {
            const line = getLine();
            if (
                line &&
                ["waitingPaymentExternalQR", "waitingScanExternalQR"].includes(line.payment_status)
            ) {
                line.setPaymentStatus("retry");

                const message = this._getErrorMessage(status);
                this.notification.add(message, { type: "warning" });
            }
        }
    },

    _getErrorMessage(status) {
        if (status === "EXPIRED") {
            return _t("Payment expired");
        }
        if (status === "CANCELLED") {
            return _t("Payment cancelled");
        }
        return _t("Payment failed");
    },
});
