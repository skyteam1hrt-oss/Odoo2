from odoo import _, api, models
from odoo.exceptions import UserError


class AccountMoveSend(models.AbstractModel):
    _inherit = 'account.move.send'

    @api.model
    def _check_move_constrains(self, moves):
        if any((move.country_id.code == 'HR' and not move.l10n_hr_operator_name) for move in moves):
            raise UserError(_("Opertator label is required for sending invoices in Croatia."))
        if any((move.country_id.code == 'HR' and not move.l10n_hr_operator_oib) for move in moves):
            raise UserError(_("Opertator OIB is required for sending invoices in Croatia."))
        super()._check_move_constraints(moves)
