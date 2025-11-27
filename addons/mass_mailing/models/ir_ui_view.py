from odoo import fields, models
from odoo.fields import Domain


class IrUiView(models.Model):
    _inherit = "ir.ui.view"

    technical_usage = fields.Selection(selection_add=[("mass_mailing", "Mass Mailing Technical")])

    def _get_used_names_domain(self, name):
        domain = super()._get_used_names_domain(name)
        return Domain('technical_usage', '=', 'mass_mailing') & Domain(domain)
