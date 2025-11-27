from odoo import models, fields


class AccountMove(models.Model):
    _inherit = 'account.move'

    can_send_as_self_invoice = fields.Boolean(
        compute='_compute_can_send_as_self_invoice',
    )

    def _compute_can_send_as_self_invoice(self):
        for move in self:
            if move.company_id.peppol_activate_self_billing_sending and move._is_exportable_as_self_invoice():
                move.can_send_as_self_invoice = True
            else:
                move.can_send_as_self_invoice = False

    def _get_mail_template(self):
        if all(move.move_type == 'in_invoice' and move.journal_id.is_self_billing for move in self):
            return self.env.ref('account_peppol_selfbilling.email_template_edi_self_billing_invoice')
        elif all(move.move_type == 'in_refund' and move.journal_id.is_self_billing for move in self):
            return self.env.ref('account_peppol_selfbilling.email_template_edi_self_billing_credit_note')
        return super()._get_mail_template()

    def _is_exportable_as_self_invoice(self):
        return super()._is_exportable_as_self_invoice() and self.journal_id.is_self_billing
