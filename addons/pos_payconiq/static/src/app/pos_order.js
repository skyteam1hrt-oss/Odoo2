import { patch } from "@web/core/utils/patch";
import { PosOrder } from "@point_of_sale/app/models/pos_order";

patch(PosOrder.prototype, {
    qrPaymentInProgress(paymentMethodId) {
        return this.payment_ids.some(
            (p) => p.payment_method_id.id === paymentMethodId.id && p.payconiqStickerInProgress
        );
    },
});
