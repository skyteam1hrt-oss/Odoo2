import { Component } from "@odoo/owl";

import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import {
    many2ManyTagsField,
    Many2ManyTagsField,
} from "@web/views/fields/many2many_tags/many2many_tags_field";

export class Many2ManyPrivatePlaceholderField extends Component {
    static template = "mail.Many2ManyPrivatePlaceholderField";
    static components = { Many2ManyTagsField };
    static props = {
        ...Many2ManyTagsField.props,
    };

    get m2mProps() {
        return {
            ...this.props,
            placeholder:
                !this.props.readonly && this.env.config.viewType === "list" ? "" : _t("Private"),
        };
    }
}

registry.category("fields").add("many2many_private_placeholder", {
    ...many2ManyTagsField,
    component: Many2ManyPrivatePlaceholderField,
});
