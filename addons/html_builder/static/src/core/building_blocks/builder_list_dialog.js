import { Component, useState } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";

export class BuilderListDialog extends Component {
    static template = "html_builder.BuilderListDialog";
    static components = { Dialog };
    static props = ["excludedRecords", "includedRecords", "close", "save"];

    setup() {
        this.state = useState({
            excludedRecords: [...this.props.excludedRecords].sort(this.sortByName),
            includedRecords: [...this.props.includedRecords],
        });
    }

    save() {
        this.props.save(this.state.includedRecords);
        this.props.close();
    }

    move(indexOrAll, remove) {
        const from = remove ? this.state.includedRecords : this.state.excludedRecords;
        const to = remove ? this.state.excludedRecords : this.state.includedRecords;
        to.push(...(indexOrAll === "all" ? from.splice(0) : from.splice(indexOrAll, 1)));
        if (remove) {
            to.sort((a, b) => (a.display_name || "").localeCompare(b.display_name || ""));
        }
    }
}
