{
    'name': "Peppol Extra Partner Fields",
    'summary': "This module adds extra fields to the partner",
    'category': 'Accounting/Accounting',
    'version': '1.0',
    'depends': [
        'account_peppol',
    ],
    'auto_install': True,
    'installable': True,
    'data': [
        'views/res_partner_views.xml',
        'data/ubl_21_templates.xml',
    ],
    'license': 'LGPL-3',
}
