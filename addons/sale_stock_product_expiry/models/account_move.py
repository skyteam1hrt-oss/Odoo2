# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import models


class AccountMove(models.Model):
    _inherit = 'account.move'

    def _get_invoiced_lot_values(self):
        self.ensure_one()
        res = super()._get_invoiced_lot_values()

        for single_lot_results in res:
            lot = self.env['stock.lot'].browse([single_lot_results['lot_id']])
            single_lot_results['lot_expiration_date'] = lot.expiration_date

        return res
