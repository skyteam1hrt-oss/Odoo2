import { registry } from "@web/core/registry";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { BorderConfigurator } from "@html_builder/plugins/border_configurator_option";
import { ShadowOption } from "@html_builder/plugins/shadow_option";

export class BentoBorderOption extends BaseOptionComponent {
    static id = "bento_border_option";
    static template = "html_builder.BentoBorderOption";
    static components = { BorderConfigurator, ShadowOption };
}

registry.category("builder-options").add(BentoBorderOption.id, BentoBorderOption);
