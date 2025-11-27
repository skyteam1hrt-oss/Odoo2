from odoo import models, fields


class AccountMove(models.Model):
    _inherit = 'account.move'

    l10n_tr_nilvera_edispatch_ids = fields.Many2many(
        'stock.picking',
        string='e-Dispatch Orders',
    )

    l10n_tr_nilvera_related_dispatches = fields.Json(
        compute='_compute_l10n_tr_related_dispatches',
    )

    l10n_tr_nilvera_company_einvoice_status = fields.Selection(
        string="Company Nilvera Status",
        related='company_id.partner_id.l10n_tr_nilvera_customer_status',
    )

    def _compute_l10n_tr_related_dispatches(self):
        for move in self:
            if move.line_ids._fields.get('sale_line_ids'):
                pickings = move.line_ids.sale_line_ids.move_ids.picking_id.filtered(
                    lambda p: p.l10n_tr_nilvera_dispatch_state == 'sent' and p.state == 'done'
                ).ids
            else:
                pickings = []
            move.l10n_tr_nilvera_related_dispatches = pickings
