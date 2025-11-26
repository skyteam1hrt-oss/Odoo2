import { Plugin } from "@html_editor/plugin";
import { isElement } from "@html_editor/utils/dom_info";
import { registry } from "@web/core/registry";
import { BaseAddProductOption } from "@html_builder/plugins/add_product_option";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { BorderConfigurator } from "@html_builder/plugins/border_configurator_option";

export class ProductCatalogDescriptionOption extends BaseOptionComponent {
    static id = "product_catalog_description_option";
    static template = "website.ProductCatalogDescriptionOption";
    static components = { BorderConfigurator };
}

export class AddProductCatalogOption extends BaseAddProductOption {
    static id = "add_product_catalog_option";
    // can probably be given as props
    buttonApplyTo =
        ":scope > :has(.s_product_catalog_dish):not(:has(.row > div .s_product_catalog_dish))";
    productSelector = ".s_product_catalog_dish";
}

export class AddProductCatalogSectionOption extends BaseAddProductOption {
    static id = "add_product_catalog_section_option";
    buttonApplyTo = ":scope > :has(.s_product_catalog_dish)";
    productSelector = ".s_product_catalog_dish";
}

export class ProductCatalogOptionPlugin extends Plugin {
    static id = "productCatalogOptionPlugin";
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        dropzone_selector: {
            selector: ".s_product_catalog_dish",
            dropNear: ".s_product_catalog_dish",
        },
        is_movable_selector: { selector: ".s_product_catalog_dish", direction: "vertical" },
        // Protect pricelist item, price, and description blocks from being
        // split/merged by the delete plugin.
        unsplittable_node_predicates: (node) =>
            isElement(node) &&
            node.matches(
                ".s_product_catalog_dish, .s_product_catalog_dish_price, .s_product_catalog_dish_description"
            ),
    };
}

registry.category("website-plugins").add(ProductCatalogOptionPlugin.id, ProductCatalogOptionPlugin);
registry
    .category("builder-options")
    .add(ProductCatalogDescriptionOption.id, ProductCatalogDescriptionOption);
registry.category("builder-options").add(AddProductCatalogOption.id, AddProductCatalogOption);
registry
    .category("builder-options")
    .add(AddProductCatalogSectionOption.id, AddProductCatalogSectionOption);
