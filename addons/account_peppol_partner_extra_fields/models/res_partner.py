from odoo import fields, models


class ResPartner(models.Model):
    _inherit = 'res.partner'

    account_peppol_gln = fields.Char(string="GLN", help="Global Location Number")
