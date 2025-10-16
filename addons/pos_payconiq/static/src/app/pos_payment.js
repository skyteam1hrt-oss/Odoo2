import { patch } from "@web/core/utils/patch";
import { PosPayment } from "@point_of_sale/app/models/pos_payment";

patch(PosPayment.prototype, {
    setPaymentStatus(value, opt = {}) {
        if (this.payment_method_id.use_payment_qr === "payconiq") {
            if (value === "waiting") {
                if (this.payment_method_id.payconiq_usage === "sticker") {
                    this.payconiqStickerInProgress = true;
                }
            }

            if (["retry", "done"].includes(value)) {
                if (this.payment_method_id.payconiq_usage === "sticker") {
                    this.payconiqStickerInProgress = false;
                }
                this.closeQRCustomerDisplay();
            }
        }
        super.setPaymentStatus(...arguments);
    },
});
