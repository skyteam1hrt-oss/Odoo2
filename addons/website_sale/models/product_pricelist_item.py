# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import models


class ProductPricelistItem(models.Model):
    _inherit = 'product.pricelist.item'

    def create(self, vals):
        res = super().create(vals)
        res._invalidate_related_product_prices()
        self.env['product.product.price']._run_cron_calculate_price_for_pricelist_products()
        return res

    def write(self, vals):
        """Invalidate and recompute the product price when updating a pricelist item."""
        self._invalidate_related_product_prices()
        res = super().write(vals)
        self._invalidate_related_product_prices()
        self.env['product.product.price']._run_cron_calculate_price_for_pricelist_products()
        return res

    def unlink(self):
        """Invalidate and recompute the product price when deleting a pricelist item."""
        self._invalidate_related_product_prices()
        super().unlink()
        self.env['product.product.price']._run_cron_calculate_price_for_pricelist_products()

    def _invalidate_related_product_prices(self):
        if self.env['product.product.price']._is_enabled():
            for item in self:
                products = item._get_pricelist_products()
                products._invalidate_product_price(pricelist_id=item.pricelist_id.id)

    def _get_pricelist_products(self):
        if self.applied_on == '3_global':
            products = self.env['product.product'].search([])
        elif self.applied_on == '2_product_category':
            products = self.env['product.product'].search([
                ('categ_id', 'child_of', self.categ_id.id),
            ])
        elif self.applied_on == '1_product':
            products = self.product_tmpl_id.product_variant_ids
        else:
            products = self.product_id
        return products

    def _show_discount_on_shop(self):
        """On ecommerce, formula rules are also expected to show discounts.

        Only for /shop, /product, and configurators, not on the cart or the checkout.
        """
        if not self:
            return False

        self.ensure_one()

        return self.compute_price == 'percentage' or (
            self.compute_price == 'formula'
            and self.price_discount
            and self.base in ('list_price', 'pricelist')
        )
