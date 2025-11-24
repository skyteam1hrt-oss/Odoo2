from odoo import models, fields


class AccountJournal(models.Model):
    _inherit = 'account.journal'

    l10n_hr_business_premises_label = fields.Char(
        string="Business premises label",
        default='1',
        required=True,
        size=20,
        help="Must contain at least one character and a maximum of 20 numeric (0-9) and/or alphabetic (a-z, A-Z) characters.",
    )
    l10n_hr_issuing_device_label = fields.Integer(    # Should it really be an Integer even if it's numeric-only?
        string="Issuing device label",
        default=1,
        required=True,
        help="Must contain only numeric characters",
    )
    l10n_hr_business_premises_label_refund = fields.Char(
        string="Business premises label (refund approval)",
        default='1',
        required=True,
        size=20,
        help="Must contain at least one character and a maximum of 20 numeric (0-9) and/or alphabetic (a-z, A-Z) characters.",
    )
    l10n_hr_issuing_device_label_refund = fields.Integer(
        string="Issuing device label (refund approval)",
        default=2,
        required=True,
        help="Must contain only numeric characters",
    )
