import { patch } from "@web/core/utils/patch";
import { PosStore } from "@point_of_sale/app/services/pos_store";

patch(PosStore.prototype, {
    qrPaymentInProgress(paymentMethodId) {
        return this.getOpenOrders().some((o) => o.qrPaymentInProgress(paymentMethodId));
    },
});
