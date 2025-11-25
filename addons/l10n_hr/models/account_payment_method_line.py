from odoo import fields, models


class AccountPaymentMethodLine(models.Model):
    _inherit = "account.payment.method.line"

    l10n_hr_payment_method_type = fields.Selection(
        selection=[
            ('T', 'Bank account'),
            ('K', 'Cards'),
            ('G', 'Cash'),
            ('O', 'Other'),
        ],
        string='Croatian Payment Method Type',
        default='T',
    )
