import pytz

from odoo import fields, models


class AccountMoveSendBatchWizard(models.TransientModel):
    _inherit = 'account.move.send.batch.wizard'

    def action_send_and_print(self, force_synchronous=False, allow_fallback_pdf=False):
        # EXTENDS 'account'
        self.ensure_one()
        for move in self.move_ids:
            if move.company_id.country_id.code == 'HR' and move.move_type in ['out_invoice', 'out_refund']:
                move.l10n_hr_invoice_time = fields.Datetime.now(pytz.timezone('Europe/Zagreb'))
        return super().action_send_and_print(force_synchronous=force_synchronous, allow_fallback_pdf=allow_fallback_pdf)
