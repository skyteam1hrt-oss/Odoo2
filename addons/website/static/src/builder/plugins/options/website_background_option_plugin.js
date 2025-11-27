import { BaseWebsiteBackgroundOption } from "@website/builder/plugins/options/background_option";
import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";

export class WebsiteBackgroundCarouselOption extends BaseWebsiteBackgroundOption {
    static id = "website_background_carousel_option";
    static defaultProps = {
        withColors: true,
        withImages: true,
        withVideos: true,
        withShapes: true,
        withColorCombinations: true,
    };
}

export class WebsiteBackgroundBGColorImageOption extends BaseWebsiteBackgroundOption {
    static id = "website_background_bg_color_image_option";
    static defaultProps = {
        withColors: true,
        withImages: true,
        withVideos: true,
        withShapes: true,
        withColorCombinations: true,
    };
}
export class WebsiteBackgroundBGColorOption extends BaseWebsiteBackgroundOption {
    static id = "website_background_bg_color_option";
    static defaultProps = {
        withColors: true,
        withImages: false,
        withColorCombinations: true,
    };
}

export class WebsiteBackgroundOnlyBGImageOption extends BaseWebsiteBackgroundOption {
    static id = "website_background_only_bg_image_option";
    static defaultProps = {
        withColors: false,
        withImages: true,
        withVideos: true,
        withShapes: true,
        withColorCombinations: false,
    };
}

export class WebsiteBackgroundOptionPlugin extends Plugin {
    static id = "websiteOption";
    carouselApplyTo = ":scope > .carousel:not(.s_carousel_cards)";
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        mark_color_level_selector_params: [
            {
                selector: WebsiteBackgroundCarouselOption.selector,
                applyTo: WebsiteBackgroundCarouselOption.applyTo,
            },
            {
                selector: WebsiteBackgroundBGColorImageOption.selector,
                exclude: WebsiteBackgroundBGColorImageOption.exclude,
            },
            {
                selector: WebsiteBackgroundBGColorOption.selector,
                exclude: WebsiteBackgroundBGColorOption.exclude,
            },
        ],
    };
}

registry
    .category("website-plugins")
    .add(WebsiteBackgroundOptionPlugin.id, WebsiteBackgroundOptionPlugin);
registry
    .category("builder-options")
    .add(WebsiteBackgroundCarouselOption.id, WebsiteBackgroundCarouselOption);
registry
    .category("builder-options")
    .add(WebsiteBackgroundBGColorImageOption.id, WebsiteBackgroundBGColorImageOption);
registry
    .category("builder-options")
    .add(WebsiteBackgroundBGColorOption.id, WebsiteBackgroundBGColorOption);
registry
    .category("builder-options")
    .add(WebsiteBackgroundOnlyBGImageOption.id, WebsiteBackgroundOnlyBGImageOption);
