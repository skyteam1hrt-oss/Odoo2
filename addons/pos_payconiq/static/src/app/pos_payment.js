import { patch } from "@web/core/utils/patch";
import { PosPayment } from "@point_of_sale/app/models/pos_payment";

patch(PosPayment.prototype, {
    setPaymentStatus(value) {
        if (this.payment_method_id.use_payment_qr === "payconiq") {
            if (value === "waiting") {
                if (this.payment_method_id.payconiq_usage === "sticker") {
                    this.payconiqStickerInProgress = true;
                }
            } else if (["retry", "done"].includes(value)) {
                if (this.payment_method_id.payconiq_usage === "sticker") {
                    this.payconiqStickerInProgress = false;
                } else if (this.payment_method_id.payconiq_usage === "display") {
                    this.closeQRCustomerDisplay();
                }
            }
        }
        super.setPaymentStatus(...arguments);
    },

    handlePaymentResponse(isPaymentSuccessful) {
        if (this.payment_method_id.use_payment_qr === "payconiq") {
            if (!isPaymentSuccessful) {
                this.setPaymentStatus("retry");
            }
            return false;
        }
        return super.handlePaymentResponse(...arguments);
    },
});
