import pytz

from odoo import fields, models


class AccountMoveSendWizard(models.TransientModel):
    _inherit = 'account.move.send.wizard'

    def action_send_and_print(self, allow_fallback_pdf=False):
        # EXTENDS 'account'
        self.ensure_one()
        if self.move_id.company_id.country_id.code == 'HR' and self.move_id.move_type in ['out_invoice', 'out_refund']:
            self.move_id.l10n_hr_invoice_time = fields.Datetime.now(pytz.timezone('Europe/Zagreb'))
        return super().action_send_and_print(allow_fallback_pdf=allow_fallback_pdf)
