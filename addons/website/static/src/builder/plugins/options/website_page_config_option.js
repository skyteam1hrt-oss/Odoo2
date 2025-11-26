import { BaseOptionComponent } from "@html_builder/core/utils";
import { registry } from "@web/core/registry";

export class TopMenuVisibilityOption extends BaseOptionComponent {
    static id = "top_menu_visibility_option";
    static template = "website.TopMenuVisibilityOption";
    static dependencies = ["websitePageConfigOptionPlugin"];

    setup() {
        super.setup();
        this.doesPageOptionExist =
            this.dependencies.websitePageConfigOptionPlugin.doesPageOptionExist;
    }
}

registry.category("builder-options").add(TopMenuVisibilityOption.id, TopMenuVisibilityOption);
