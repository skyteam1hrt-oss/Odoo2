import { registry } from "@web/core/registry";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { BorderConfigurator } from "@html_builder/plugins/border_configurator_option";
import { ShadowOption } from "@html_builder/plugins/shadow_option";

// TODO DUAU: other argument to put BorderConfigurator and ShadowOption directly in BaseOptionComponent
export class BorderOption extends BaseOptionComponent {
    static id = "border_option";
    static template = "website.BorderOption";
    static components = {
        BorderConfigurator,
        ShadowOption,
    };
}

registry.category("builder-options").add(BorderOption.id, BorderOption);
