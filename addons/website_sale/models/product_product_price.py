# Part of Odoo. See LICENSE file for full copyright and licensing details.

from datetime import timedelta

from odoo import fields, models


class ProductPrice(models.Model):
    _name = 'product.product.price'
    _description = "Product Variant Price"
    _order = 'pricelist_id, price desc'

    product_product_id = fields.Many2one(
        comodel_name='product.product', ondelete='cascade', required=True
    )
    product_tmpl_id = fields.Many2one(related='product_product_id.product_tmpl_id', store=True, index=True)
    pricelist_id = fields.Many2one(
        comodel_name='product.pricelist', required=True, ondelete='cascade'
    )
    pricelist_item_id = fields.Many2one(comodel_name='product.pricelist.item', ondelete='cascade')
    price = fields.Float()
    is_updated = fields.Boolean(default=False)
    last_update_date = fields.Datetime(readonly=True, required=True, default=fields.Datetime.now)

    _sql_constraints = [(
        'unique_product_pricelist',
        'unique(product_product_id, pricelist_id)',
        'Only one product price allowed per product and pricelist!')
    ]

    def _invalidate_price(self):
        self.is_updated = False

    def _calculate_price(self):
        """Compute the price of the product variant according to the pricelist."""
        self.ensure_one()
        compute_time = fields.Datetime.now()
        res_tuple, = self.pricelist_id._compute_price_rule(self.product_product_id, 1).values()
        self.price = res_tuple[0]
        if not res_tuple[1]:
            self.pricelist_item_id = res_tuple[1]
        self.is_updated = True
        self.last_update_date = compute_time

    def _cron_calculate_product_price(self):
        """Recompute the obsolete prices of all products."""
        if not self.env['res.groups']._is_feature_enabled('product.group_product_pricelist'):
            return
        today = fields.Datetime.now()
        products_to_update = self.env['product.product.price'].search([
            '|',
            ('is_updated', '=', False),
            ('last_update_date', '<', today - timedelta(days=1)),
        ])
        self.env['ir.cron']._commit_progress(remaining=len(products_to_update))
        for product in products_to_update:
            product._calculate_price()
            product.is_updated = True
            product.last_update_date = today
            remaining_time = self.env['ir.cron']._commit_progress(processed=1)
            if not remaining_time:
                break

    def _run_cron_calculate_price_for_pricelist_products(self):
        """Trigger the cron to recompute the price of all products."""
        if not self.env['res.groups']._is_feature_enabled('product.group_product_pricelist'):
            return
        cron = self.env.ref(
            'website_sale.ir_cron_calculate_product_price', raise_if_not_found=False
        )
        cron_enabled = cron and cron.sudo().active
        if cron_enabled:
            cron._trigger()
