import { Plugin } from "@html_editor/plugin";
import { isElement } from "@html_editor/utils/dom_info";
import { registry } from "@web/core/registry";
import { BaseAddProductOption } from "@html_builder/plugins/add_product_option";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { BorderConfigurator } from "@html_builder/plugins/border_configurator_option";

export class PriceListCafeDescriptionOption extends BaseOptionComponent {
    static id = "price_list_cafe_description_option";
    static template = "website.PriceListCafeDescriptionOption";
    static components = { BorderConfigurator };
}

export class AddProductPricelistCafeOption extends BaseAddProductOption {
    static id = "add_product_pricelist_cafe_option";
    buttonApplyTo =
        ":scope > :has(.s_pricelist_cafe_item):not(:has(.row > div .s_pricelist_cafe_item))";
    productSelector = ".s_pricelist_cafe_item";
}

export class AddProductPricelistCafeRowOption extends BaseAddProductOption {
    static id = "add_product_pricelist_cafe_row_option";
    buttonApplyTo = ":scope > :has(.s_pricelist_cafe_item)";
    productSelector = ".s_pricelist_cafe_item";
}

export class PriceListCafePlugin extends Plugin {
    static id = "priceList";
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        dropzone_selector: {
            selector: ".s_pricelist_cafe_item",
            dropNear: ".s_pricelist_cafe_item",
        },
        is_movable_selector: { selector: ".s_pricelist_cafe_item", direction: "vertical" },
        // Protect pricelist item, price, and description blocks from being
        // split/merged by the delete plugin.
        unsplittable_node_predicates: (node) =>
            isElement(node) &&
            node.matches(
                ".s_pricelist_cafe_item, .s_pricelist_cafe_item_price, .s_pricelist_cafe_item_description"
            ),
    };
}

registry.category("website-plugins").add(PriceListCafePlugin.id, PriceListCafePlugin);
registry
    .category("builder-options")
    .add(PriceListCafeDescriptionOption.id, PriceListCafeDescriptionOption);
registry
    .category("builder-options")
    .add(AddProductPricelistCafeOption.id, AddProductPricelistCafeOption);
registry
    .category("builder-options")
    .add(AddProductPricelistCafeRowOption.id, AddProductPricelistCafeRowOption);
