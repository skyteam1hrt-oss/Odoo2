import { Component } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";

export class InstallModuleDialog extends Component {
    static components = { Dialog };
    static template = "crm_iap_mine.InstallModuleDialog";
    static props = {
        title: String,
        installationText: String,
        installModule: Function,
        close: Function,
    };

    setup() {}

    onClickInstall() {
        this.props.close();
        this.props.installModule();
    }

    onClose() {
        this.props.close()
    }
}
