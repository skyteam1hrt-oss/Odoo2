# coding: utf-8

from odoo import fields, models


class ResCity(models.Model):
    _inherit = 'res.city'

    l10n_cz_district_id = fields.Many2one(
        'l10n_cz.res.district',
        'District',
        domain="[('country_id', '=', country_id), ('state_id', '=', state_id)]",
    )
    l10n_cz_city_code = fields.Char(string="City code")
