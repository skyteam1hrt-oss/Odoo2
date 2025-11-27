import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { CharField, charField } from "@web/views/fields/char/char_field";

export class CharFieldWithRemovalDate extends CharField {
    static template = "product_expiry.CharFieldWithRemovalDate";
    static props = {
        ...CharField.props,
        removalDate: { type: String, optional: true },
    };

    get removalDate() {
        const removalDateValue = this.props.record.data.removal_date;
        return removalDateValue ? removalDateValue.toFormat("MMM d, h:mm a") : "";
    }
}

export const charFieldWithRemovalDate = {
    ...charField,
    component: CharFieldWithRemovalDate,
    supportedOptions: [
        {
            label: _t("Removal Date"),
            name: "removalDate",
            type: "string",
        },
    ],
    extractProps: ({ options }) => ({
        removalDate: options.removalDate,
    }),
};

registry.category("fields").add("char_field_with_removal_date", charFieldWithRemovalDate);
