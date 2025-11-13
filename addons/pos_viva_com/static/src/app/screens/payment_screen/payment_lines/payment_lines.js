import { PaymentScreenPaymentLines } from "@point_of_sale/app/screens/payment_screen/payment_lines/payment_lines";
import { patch } from "@web/core/utils/patch";
import { useVivaApp } from "../../../hooks/use_viva_app";

patch(PaymentScreenPaymentLines.prototype, {
    setup() {
        super.setup();
        this.vivaApp = useVivaApp();
    },
    isVivaIntegrated(line) {
        if (!line) {
            return false;
        }
        const isAndroid = navigator.userAgent.toLowerCase().includes("android");
        const usingApp = window.localStorage.getItem("vivawallet_app_answer") === "true";
        const isVivaMethod = line.payment_method_id.use_payment_terminal === "viva_com";

        return isAndroid && usingApp && isVivaMethod;
    },

    resetIntegration(line) {
        window.localStorage.removeItem("vivawallet_app_answer");
        this.vivaApp.abort(line);
    },
});
