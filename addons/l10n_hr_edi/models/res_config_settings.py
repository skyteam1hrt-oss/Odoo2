from odoo import fields, models


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    l10n_hr_mer_proxy_state = fields.Selection(related='company_id.l10n_hr_mer_proxy_state')
    l10n_hr_mer_username = fields.Char(related='company_id.l10n_hr_mer_username', readonly=False)
    l10n_hr_mer_password = fields.Char(related='company_id.l10n_hr_mer_password', readonly=False)
    l10n_hr_mer_company_id = fields.Char(related='company_id.l10n_hr_mer_company_id', readonly=False)
    l10n_hr_mer_company_bu = fields.Char(related='company_id.l10n_hr_mer_company_bu', readonly=False)
    l10n_hr_mer_software_id = fields.Char(related='company_id.l10n_hr_mer_software_id', readonly=False)
    l10n_hr_mer_purchase_journal_id = fields.Many2one(related='company_id.l10n_hr_mer_purchase_journal_id', readonly=False)
    l10n_hr_mer_proxy_mode = fields.Selection(related='company_id.l10n_hr_mer_proxy_mode', readonly=False)

    # -------------------------------------------------------------------------
    # BUSINESS ACTIONS
    # -------------------------------------------------------------------------

    def button_l10n_hr_activate_mojeracun(self):
        self.ensure_one()
        self.company_id._l10n_hr_activate_mojeracun()

    def button_l10n_hr_deactivate_mojeracun(self):
        self.ensure_one()
        self.company_id.l10n_hr_mer_proxy_state = 'inactive'
        # Currently not available
        #if self.company_id.eracun_edi_user:
        #    self.company_id.eracun_edi_user._mer_deregister_participant()

    def action_l10n_hr_open_mojeracun_form(self):
        self.ensure_one()
        registration_wizard = self.env['mojeracun.registration.wizard'].create({'company_id': self.company_id.id})
        registration_action = registration_wizard._action_open_mojeracun_form(reopen=False)
        return registration_action
