import { BaseOptionComponent } from "@html_builder/core/utils";
import { BorderConfigurator } from "@html_builder/plugins/border_configurator_option";
import { onWillStart } from "@odoo/owl";

export class PortalOption extends BaseOptionComponent {
    static template = "website.PortalOption";
    static selector = ".o_portal_index_card > a";
    static editableOnly = false;
    static components = { BorderConfigurator };
}

export class PortalCardVisibilityOption extends BaseOptionComponent {
    static template = "website.PortalCardVisibilityOption";
    static selector = ".o_portal_wrap";
    static editableOnly = false;
    static reloadTarget = true;

    setup() {
        super.setup();
        onWillStart(async () => {
            this.entries = await this.env.services.orm.searchRead(
                "portal.entry",
                ["&", ["is_config_card", "!=", true], ["category", "!=", "alert"]],
                ["name", "id"]
            );
        });
    }
}
