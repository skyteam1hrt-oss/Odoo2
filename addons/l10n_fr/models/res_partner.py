import re

from odoo import api, fields, models

REPETABILITE_MAP = {
    'B': 'B',
    'BIS': 'B',
    'T': 'T',
    'TER': 'T',
    'Q': 'Q',
    'QUATER': 'Q',
    'C': 'C',
}


class ResPartner(models.Model):
    _inherit = 'res.partner'

    l10n_fr_is_french = fields.Boolean(compute='_compute_l10n_fr_is_french')

    @api.depends('country_code')
    def _compute_l10n_fr_is_french(self):
        for partner in self:
            partner.l10n_fr_is_french = partner.country_code in self.env['res.company']._get_france_country_codes()

    def _parse_address_parts(self, numero, rep_raw, rest, is_start=True):
        rep_raw = (rep_raw or "").strip().upper()
        if rep_raw and rep_raw in REPETABILITE_MAP:
            rep = REPETABILITE_MAP[rep_raw]
            voie = rest
        else:
            rep = ""
            voie = (rep_raw + " " + rest).strip() if is_start and rep_raw else rest
        return numero, rep, voie

    def _compute_street_data(self):
        """ Overrides base_address_extended to adhere to French specificities. """

        pattern_start = re.compile(r'^(?P<num>\d+)\s*(?P<rep>[A-Za-z]+)?\s*(?P<rest>.*)$')
        pattern_end = re.compile(r'^(?P<rest>.*\D)\s*(?P<num>\d+)\s*(?P<rep>[A-Za-z]+)?$')

        irrelevant_partners = self.env['res.partner']

        for partner in self:
            street = partner.street
            if not street:
                continue
            if partner.country_code != 'FR':
                irrelevant_partners |= partner
                continue

            match = pattern_start.match(street)
            if match:
                numero, rep, voie = self._parse_address_parts(
                    match.group("num"), match.group("rep"), match.group("rest").strip(), is_start=True,
                )
                if numero:
                    partner.update({
                        'street_name': voie,
                        'street_number': numero,
                        'street_number2': rep,
                    })
                    continue

            match = pattern_end.match(street)
            if match:
                numero, rep, voie = self._parse_address_parts(
                    match.group("num"), match.group("rep"), match.group("rest").strip(), is_start=False,
                )
                if numero:
                    partner.update({
                        'street_name': voie,
                        'street_number': numero,
                        'street_number2': rep,
                    })
                    continue

            partner.update({
                'street_name': partner.street,
                'street_number': False,  # Does this need to be False?
                'street_number2': False,
            })

        return super(ResPartner, irrelevant_partners)._compute_street_data()
