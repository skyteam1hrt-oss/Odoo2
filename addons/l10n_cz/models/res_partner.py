# coding: utf-8

from odoo import api, fields, models, _


class ResPartner(models.Model):
    _inherit = 'res.partner'

    # == Address ==
    l10n_cz_district = fields.Char(
        string="District Name",
        store=True, readonly=False,
        compute='_compute_l10n_cz_district')
    l10n_cz_district_id = fields.Many2one(
        comodel_name='l10n_cz.res.district',
        string="District",
        help="Optional attribute used in the XML that serves to define the locality where the domicile is located.")

    @api.depends('l10n_cz_district_id')
    def _compute_l10n_cz_district(self):
        for partner in self:
            partner.l10n_cz_district = partner.l10n_cz_district_id.name
