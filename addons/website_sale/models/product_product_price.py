# Part of Odoo. See LICENSE file for full copyright and licensing details.

from datetime import timedelta

from odoo import api, fields, models


class ProductPrice(models.Model):
    _name = 'product.product.price'
    _description = "Product Variant Price"
    _order = 'pricelist_id, price desc'

    product_product_id = fields.Many2one(
        comodel_name='product.product', ondelete='cascade', required=True
    )
    product_tmpl_id = fields.Many2one(
        related='product_product_id.product_tmpl_id', store=True, index=True
    )
    pricelist_id = fields.Many2one(
        comodel_name='product.pricelist', required=True, ondelete='cascade'
    )
    pricelist_item_id = fields.Many2one(comodel_name='product.pricelist.item')
    price = fields.Float()
    is_updated = fields.Boolean(default=False)
    last_update_date = fields.Datetime(readonly=True, default=fields.Datetime.now)

    _unique_product_pricelist = models.Constraint(
        'unique(product_product_id, pricelist_id)',
        'Only one product price allowed per product and pricelist!',
    )

    @api.model
    def _is_enabled(self):
        """Check if the cron is enabled and the product pricelist feature is enabled."""
        cron = self.env.ref(
            'website_sale.ir_cron_calculate_product_price', raise_if_not_found=False
        )
        cron_enabled = cron and cron.sudo().active
        pl_enabled = self.env['res.groups']._is_feature_enabled('product.group_product_pricelist')
        return pl_enabled and cron_enabled

    def _invalidate(self):
        self.is_updated = False

    @api.model
    def _cron_calculate_product_price(self, batch_size=100):
        """Recompute the obsolete prices of all products."""
        if not self._is_enabled():
            return
        ProductPrice = self.env['product.product.price']
        today = fields.Datetime.now().replace(hour=2, minute=0, second=0)
        domain = [
            '|', ('is_updated', '=', False), ('last_update_date', '<', today - timedelta(days=1))
        ]
        prices_to_update_by_pricelist = ProductPrice._read_group(
            domain, groupby=['pricelist_id'], aggregates=['id:recordset']
        )
        self.env['ir.cron']._commit_progress(remaining=ProductPrice.search_count(domain))
        for pricelist_id, prices_to_update in prices_to_update_by_pricelist:
            for offset in range(0, len(prices_to_update), batch_size):
                prices_batch = prices_to_update[offset : offset + batch_size]
                res = pricelist_id._compute_price_rule(prices_batch.product_product_id, 1)
                for product_price in prices_batch:
                    product_id = product_price.product_product_id.id
                    product_price.price, product_price.pricelist_item_id = res[product_id]
                prices_batch.is_updated = True
                prices_batch.last_update_date = today
                remaining_time = self.env['ir.cron']._commit_progress(processed=len(prices_batch))
                if not remaining_time:
                    break

    @api.model
    def _run_cron_calculate_price_for_pricelist_products(self):
        """Trigger the cron to recompute the price of all products."""
        if not self._is_enabled():
            self.env.ref('website_sale.ir_cron_calculate_product_price')._trigger()
