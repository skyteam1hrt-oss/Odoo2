from odoo import fields, models


class ResCity(models.Model):
    _inherit = 'res.city'

    l10n_fr_code = fields.Char(
        string="Code",
        help="The INSEE code of the city, used for French reports.",
    )
