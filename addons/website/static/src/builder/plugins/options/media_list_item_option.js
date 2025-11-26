import { BaseOptionComponent } from "@html_builder/core/utils";
import { BorderConfigurator } from "@html_builder/plugins/border_configurator_option";
import { ShadowOption } from "@html_builder/plugins/shadow_option";
import { BaseWebsiteBackgroundOption } from "@website/builder/plugins/options/background_option";
import { registry } from "@web/core/registry";

// TODO: BorderConfigurator and ShadowOption directly in BaseOptionComponent ?
// TODO DUAU: check the idea above, it's the case for a lot of options.
export class MediaListItemOption extends BaseOptionComponent {
    static id = "media_list_item_option";
    static template = "website.MediaListItemOption";
    static components = {
        BorderConfigurator,
        ShadowOption,
        BaseWebsiteBackgroundOption,
    };
}

registry.category("builder-options").add(MediaListItemOption.id, MediaListItemOption);
