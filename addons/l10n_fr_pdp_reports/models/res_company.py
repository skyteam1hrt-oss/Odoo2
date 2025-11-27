from odoo import fields, models


class ResCompany(models.Model):
    _inherit = 'res.company'

    l10n_fr_pdp_enabled = fields.Boolean(
        string="Enable PDP E-reporting",
        help="Activate Flux 10 e-reporting generation for this company.",
    )
    l10n_fr_pdp_route_code = fields.Char(
        string="PDP Routing Identifier",
        help="Temporary Annuaire routing identifier used in the Flux 10 headers until the real API is available.",
    )
    l10n_fr_pdp_periodicity = fields.Selection(
        selection=[
            ('decade', "Décade (1-10 / 11-20 / 21-fin)"),
            ('monthly', "Mensuelle"),
            ('bimonthly', "Bimestrielle"),
        ],
        string="Transaction Periodicity",
        default='decade',
        help="Legal reporting period for transaction flows according to the TVA regime table.",
    )
    l10n_fr_pdp_payment_periodicity = fields.Selection(
        selection=[('monthly', "Mensuelle"), ('bimonthly', "Bimestrielle")],
        string="Payment Periodicity",
        default='monthly',
        help="Frequency applied to payment flows; defaults to the monthly deadline described in Tableau 12.",
    )
    l10n_fr_pdp_deadline_override_start = fields.Integer(
        string="Deadline Override Start Day",
        help="Optional start day (1-31) to simulate the opening of the send window for testing.",
    )
    l10n_fr_pdp_deadline_override_end = fields.Integer(
        string="Deadline Override End Day",
        help="Optional end day (1-31) to simulate the closing of the send window for testing.",
    )
    l10n_fr_pdp_send_mode = fields.Selection(
        selection=[('auto', "Automatic cron"), ('manual', "Manual only")],
        string="PDP Send Mode",
        default='auto',
        help="Choose whether the sending cron dispatches ready flows automatically.",
    )
