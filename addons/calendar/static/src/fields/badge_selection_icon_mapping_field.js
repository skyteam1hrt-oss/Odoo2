import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import {
    BadgeSelectionField,
    badgeSelectionField,
} from "@web/views/fields/badge_selection/badge_selection_field";

export class BadgeSelectionIconMappingField extends BadgeSelectionField {
    static template = "calendar.BadgeSelectionIconMappingField";
    static props = {
        ...BadgeSelectionField.props,
        iconMapping: { type: Object, optional: true },
        defaultIcon: { type: String, optional: true },
    };
    static defaultProps = {
        defaultIcon: "fa-check",
    };

    getIconMapping(selectionValue) {
        return this.props.iconMapping?.[selectionValue] || this.props.defaultIcon;
    }
}

export const badgeSelectionIconMappingField = {
    ...badgeSelectionField,
    component: BadgeSelectionIconMappingField,
    displayName: _t("Badges with Icon for Selection Field"),
    supportedTypes: ["selection"],
    extractProps({ options }) {
        return {
            ...badgeSelectionField.extractProps(...arguments),
            iconMapping: options.icon_mapping,
            defaultIcon: options.default_icon,
        };
    },
};

registry.category("fields").add("selection_badge_icon_mapping", badgeSelectionIconMappingField);
