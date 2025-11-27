# -*- coding: utf-8 -*-
from . import models, wizard


def _l10n_sa_edi_post_init(env):
    for company in env['res.company'].search([('chart_template', '=', 'sa'), ('parent_id', '=', False)]):
        Template = env['account.chart.template'].with_company(company)
        Template._load_data({
            'account.tax': Template._get_sa_edi_account_tax(),
        })
