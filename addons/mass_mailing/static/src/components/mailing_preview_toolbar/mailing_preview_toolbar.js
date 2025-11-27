import { registry } from "@web/core/registry";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
import { Component } from "@odoo/owl";

export class MailingPreviewToolbar extends Component {
    static template = "mass_mailing.MailingPreviewToolbar";
    static props = {
        ...standardFieldProps,
    };

    togglePreview(is_mobile) {
        this.props.record.update({ is_mobile });
    }
}

export const mailingPreviewToolbar = {
    component: MailingPreviewToolbar,
};

registry.category("fields").add("mailing_preview_toolbar", mailingPreviewToolbar);
