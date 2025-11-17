import { HtmlField } from "@html_editor/fields/html_field";
import { onWillStart } from "@odoo/owl";

import { Pager } from "@web/core/pager/pager";
import { _t } from "@web/core/l10n/translation";
import { RecordSelector } from "@web/core/record_selectors/record_selector";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";

class MailTemplatePreviewBodyField extends HtmlField {
    static components = {
        ...super.components,
        RecordSelector,
        Pager,
    };
    static template = "mail.MailTemplatePreviewBodyField";

    setup() {
        super.setup();
        this.notification = useService("notification");
        this.orm = useService("orm");

        if (this.currentResId) {
            onWillStart(async () => {
                this.ids = [this.currentResId];
                // Load other records to enable navigation
                const records = await this.orm.searchRead(
                    this.props.record.data.resource_ref.resModel,
                    [["id", "!=", this.currentResId]],
                    ["id"],
                    { limit: 9 }
                );
                records.map((r) => this.ids.push(r.id));
            });
        }
    }

    get currentResId() {
        return this.props.record.data?.resource_ref?.resId || false;
    }

    set currentResId(value) {
        if (!value) {
            this.notification.add(_t("Please select a record to preview the template."), {
                type: "warning",
            });
            return;
        }

        this.props.record.update({
            resource_ref: {
                resModel: this.props.record.data.resource_ref.resModel,
                resId: value,
                displayName: this.props.record.data.resource_ref.displayName,
            },
        });
    }

    get multiRecordSelectorProps() {
        return {
            fieldString: this.props.record.data.resource_ref.resModel,
            resId: this.currentResId,
            resModel: this.props.record.data.resource_ref.resModel || "",
            update: (resId) => {
                this.currentResId = resId;
            },
        };
    }

    get pagerProps() {
        return {
            limit: 1,
            offset: this.ids?.indexOf(this.currentResId) || 0,
            total: this.ids?.length || 0,
        };
    }

    updatePager({ offset }) {
        this.currentResId = this.ids?.[offset];
    }
}

export const mailTemplatePreviewBodyField = {
    component: MailTemplatePreviewBodyField,
};

registry.category("fields").add("mail_template_preview_body", mailTemplatePreviewBodyField);
