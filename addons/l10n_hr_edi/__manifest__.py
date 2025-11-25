{
    'name': 'Croatia - e-invoicing',
    'version': '1.0',
    'category': 'Accounting/Localizations/Reporting',
    'description': """
e-invoicing for Croatia
    """,
    'depends': [
        'l10n_hr',
        'account_edi_ubl_cii',
        'account_peppol',
    ],
    'data': [
        'data/cron.xml',
        'security/ir.model.access.csv',
        'data/l10n_hr_tax_category.xml',
        'views/account_journal_views.xml',
        'views/account_move_views.xml',
        'views/account_tax_views.xml',
        'views/res_config_settings_views.xml',
        'views/ubl_hr_templates.xml',
        'wizard/mer_reject_wizard_views.xml',
    ],
    'demo': [
        'demo/demo_company.xml',
    ],
    'installable': True,
    'website': 'https://www.odoo.com/app/accounting',
    'license': 'OEEL-1',
}
