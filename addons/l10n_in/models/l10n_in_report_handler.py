from odoo import models


class AccountReport(models.Model):
    _inherit = 'account.report'

    def _init_options_buttons(self, options, previous_options):
        super()._init_options_buttons(options, previous_options)
        company = self.env.company
        generic_report_id = self.env.ref('account.generic_tax_report').id

        # Remove 'Returns' button from generic report for indian company
        if company.country_id.code == 'IN' and self.id == generic_report_id and not self.root_report_id:
            options['buttons'] = [
                button for button in options['buttons']
                if button.get('action') != 'action_open_returns'
            ]

    def _is_available_for(self, options):
        in_companies = self.env.companies.filtered(lambda c: c.account_fiscal_country_id.code == 'IN')
        if in_companies:
            has_tcs = any(c.l10n_in_tcs_feature for c in in_companies)
            has_tds = any(c.l10n_in_tds_feature for c in in_companies)
            external_ids = self._get_external_ids()
            allowed_reports = self.filtered(lambda r: not (
                (external_ids.get(r.id) and external_ids[r.id][0] == 'l10n_in.tcs_report' and not has_tcs) or
                (external_ids.get(r.id) and external_ids[r.id][0] == 'l10n_in.tds_report' and not has_tds)
            ))
            return super(AccountReport, allowed_reports)._is_available_for(options)
        return super()._is_available_for(options)
