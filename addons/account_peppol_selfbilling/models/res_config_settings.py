from odoo import models, fields


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    peppol_activate_self_billing = fields.Boolean(
        string="Activate self-billing",
        help="If activated, you will be able to send and receive self-billed invoices via Peppol."
             "You can still disable reception by disabling the self-billing document types below.",
        related='company_id.peppol_activate_self_billing_sending',
        readonly=False,
    )
    peppol_self_billing_reception_journal_id = fields.Many2one(
        related='company_id.peppol_self_billing_reception_journal_id',
        readonly=False
    )
