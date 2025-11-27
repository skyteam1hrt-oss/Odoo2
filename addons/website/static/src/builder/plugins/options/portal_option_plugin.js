import { PortalOption, PortalCardVisibilityOption } from "./portal_option";
import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";
import { withSequence } from "@html_editor/utils/resource";
import { StyleAction } from "@html_builder/core/core_builder_action_plugin";
import { BuilderAction } from "@html_builder/core/builder_action";

class PortalOptionPlugin extends Plugin {
    static id = "portalOption";
    static dependencies = ["customizeWebsite"];

    resources = {
        builder_options: [
            withSequence(1, PortalOption),
            withSequence(2, PortalCardVisibilityOption),
        ],
        builder_actions: {
            SetStylePortalCardAction,
            CardVisibilityOptionAction,
        },
        clean_for_save_handlers: this.cleanForSave.bind(this),
        immutable_link_selectors: [".o_portal_index_card > *"],
    };

    setup() {
        this.previousValues = new Map();
        const titleElements = this.editable.querySelectorAll(
            "[data-oe-model='portal.entry'][data-oe-field='name']"
        );

        titleElements.forEach((el) => {
            const id = el.dataset.oeId;
            if (id && !this.previousValues.has(id)) {
                this.previousValues.set(id, (el.textContent || "").trim());
            }
        });
    }

    cleanForSave({ root }) {
        if (root.matches("[data-oe-model='portal.entry'][data-oe-field='name']")) {
            const id = root.dataset.oeId;
            const currentValue = (root.textContent || "").trim();
            const originalValue = this.previousValues.get(id);

            if (!currentValue && originalValue) {
                root.textContent = originalValue;
            }
        }
    }
}

class SetStylePortalCardAction extends StyleAction {
    static id = "setStylePortalCard";
    static dependencies = ["customizeWebsite", "color"];

    setup() {
        this.preview = false;
        this.dependencies.customizeWebsite.withCustomHistory(this);
    }
    async apply({ params, value }) {
        const styleName = params.mainParam;
        const variableMap = {
            "border-style": "portal-card-border-style",
            "border-radius": "portal-card-border-radius",
            "border-width": "portal-card-border-width",
            "border-color": "portal-card-border-color",
        };

        if (styleName in variableMap) {
            if (styleName === "border-color") {
                return this.dependencies.customizeWebsite.customizeWebsiteColors({
                    [variableMap[styleName]]: value,
                });
            }
            return this.dependencies.customizeWebsite.customizeWebsiteVariables({
                [variableMap[styleName]]: value,
            });
        }
    }
}

class CardVisibilityOptionAction extends BuilderAction {
    static id = "cardVisibilityOption";

    setup() {
        this.reload = {};
    }
    apply({ value }) {
        this.toggleCardVisibility(value, true);
    }
    clean({ value }) {
        this.toggleCardVisibility(value, false);
    }
    async toggleCardVisibility(value, show) {
        await this.services.orm.write("portal.entry", [parseInt(value)], {
            show_in_portal: show,
        });
    }
    isApplied({ editingElement, value }) {
        return !!editingElement.querySelector(`[data-id='${value}']`);
    }
}

registry.category("website-plugins").add(PortalOptionPlugin.id, PortalOptionPlugin);
