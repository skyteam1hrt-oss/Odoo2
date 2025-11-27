import { Component, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { Dialog } from "@web/core/dialog/dialog";

export class SelectDefaultPrinterPopup extends Component {
    static template = "point_of_sale.SelectDefaultPrinterPopup";
    static components = { Dialog };
    static props = {
        receipt_printers: Array,
        close: Function,
        getPayload: Function,
    };

    setup() {
        this.state = useState({
            selectedId: null,
        });
    }

    confirmSelection() {
        if (!this.state.selectedId) {
            return;
        }
        this.props.getPayload({ printerId: this.state.selectedId });
        this.props.close();
    }

    cancel() {
        this.props.close();
    }
}

registry.category("popups").add("SelectDefaultPrinterPopup", SelectDefaultPrinterPopup);
