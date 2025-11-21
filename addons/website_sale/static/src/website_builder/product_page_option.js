import { BaseOptionComponent, useDomState } from "@html_builder/core/utils";
import { MultiRecordSelector } from "@web/core/record_selectors/multi_record_selector";
import { rpc } from "@web/core/network/rpc";
import { useService } from "@web/core/utils/hooks";
import { _t } from "@web/core/l10n/translation";

export class ProductPageOption extends BaseOptionComponent {
    static template = "website_sale.ProductPageOption";
    static components = { MultiRecordSelector }
    static dependencies = ["productPageOption"];
    static selector = "main:has(.o_wsale_product_page)";
    static title = _t("Product Page");
    static editableOnly = false;

    setup() {
        super.setup();
        this.orm = useService("orm");
        this.domState = useDomState(async (el) => {
            const productDetailEl = el.querySelector("#product_detail");
            const productDetailMainEl = el.querySelector("#product_detail_main");
            const mainEl = this.document.querySelector(ProductPageOption.selector);
            const productProduct = mainEl.querySelector('[data-oe-model="product.product"]');
            const productTemplate = mainEl.querySelector('[data-oe-model="product.template"]');
            const variantID = productProduct ? productProduct.dataset.oeId : null;
            const productId = productTemplate ? productTemplate.dataset.oeId : null;
            const productPageCarouselEl = el.querySelector("#o-carousel-product");
            const productPageGridEl = el.querySelector("#o-grid-product");
            const hasImages = !productDetailEl.classList.contains(
                "o_wsale_product_page_opt_image_width_none"
            );
            const isFullImage = productDetailEl.classList.contains(
                "o_wsale_product_page_opt_image_width_100_pc"
            );
            const multipleImages =
                hasImages &&
                productDetailMainEl.querySelector(".o_wsale_product_images")?.dataset.imageAmount >
                    1;
            const isGrid = !!productDetailMainEl.querySelector("#o-grid-product");
            const hasCarousel = !!productPageCarouselEl;
            const hasGrid = !!productPageGridEl;
            const product = variantID ?
                                (await this.orm.searchRead(
                                    "product.product",
                                    [["id", "=", variantID]],
                                    ["product_tag_ids","additional_product_tag_ids"]
                                ))[0]
                                :
                                (await this.orm.searchRead(
                                    "product.template",
                                    [["id", "=", productId]],
                                    ["product_tag_ids"]
                                ))[0];

            return {
                hasImages,
                isFullImage,
                multipleImages,
                isGrid,
                hasCarousel,
                hasGrid,
                product,
                productId,
                variantID,
            };
        });
    }

    getMultiRecordSelectorProps(field) {
        return {
            resModel: "product.tag",
            resIds: this.domState.product ? this.domState.product[field] : [],
            update: async (resIds) => {
                const model = this.domState.variantID ? "product.product" : "product.template";
                await rpc("/shop/config/product", {
                    product_id: parseInt(this.domState.variantID || this.domState.productId),
                    model: model,
                    tag_field: field,
                    tag_ids: resIds,
                });
                this.domState.product[field] = resIds;
            },
            buildQuickCreate: ({ request }) => ({
                cssClass: "o_m2o_dropdown_option",
                label: _t("Create %s", request),
                onSelect: async () => {
                    const model = this.domState.variantID ? "product.product" : "product.template";
                    const new_tag = await this.orm.create("product.tag", [{ name: request }]);
                    const resIds = this.domState.product[field].concat(new_tag);
                    await rpc("/shop/config/product", {
                        product_id: parseInt(this.domState.variantID || this.domState.productId),
                        model: model,
                        tag_field: field,
                        tag_ids: resIds,
                    });
                    this.domState.product[field] = resIds;
                },
            }),
        };
    }
}
