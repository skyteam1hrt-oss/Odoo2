import { registry } from "@web/core/registry";
import { Base } from "./related_models";

export class PosPaymentMethod extends Base {
    static pythonModel = "pos.payment.method";

    get payment_interface() {
        return this.payment_terminal || this.payment_qr;
    }
}

registry.category("pos_available_models").add(PosPaymentMethod.pythonModel, PosPaymentMethod);
