import pytz

from odoo import api, fields, models


class MojEracunRejectInvoice(models.TransientModel):
    _name = 'mojeracun.reject.wizard'
    _description = "MojEracun Reject Invoice Wizard"

    move_id = fields.Many2one(comodel_name='account.move', required=True)
    rejection_type = fields.Selection(
        string="Rejection reason type",
        selection=[
            ('N', "'N' - Data discrepancy that does not affect tax calculation"),
            ('U', "'U' - Data discrepancy that affects tax calculation"),
            ('O', "'O' - Other"),
        ],
        required=True
    )
    rejection_description = fields.Char(string="Rejection reason description", required=True)

    @api.model
    def default_get(self, fields_list):
        # EXTENDS 'base'
        results = super().default_get(fields_list)
        if 'move_id' in fields_list and 'move_id' not in results:
            move_id = self._context.get('active_ids', [])[0]
            results['move_id'] = move_id
        return results

    def button_reject_invoice(self):
        if self.move_id.l10n_hr_mer_document_id:
            self.env['account_edi_mojeracun_proxy_client.user']._mer_api_reject_with_id(
                self.move_id.company_id,
                self.move_id.l10n_hr_mer_document_id,
                fields.Datetime.now(pytz.timezone('Europe/Zagreb')).strftime("%Y-%m-%dT%H:%M:%S"),
                self.rejection_type,
                self.rejection_description,
            )
            self.move_id.button_cancel()
