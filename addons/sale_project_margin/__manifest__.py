{
    'name': 'Service Margins in Sales Orders',
    'summary': 'Bridge module between Sales Margin and Project',
    'description': """
Allows to compute accurate margin for Service sales.
======================================================
""",
    'category': 'Sales/Sales',
    'depends': ['sale_margin', 'project'],
    'auto_install': True,
    'data': [
        'views/project_task_views.xml',
    ],
    'author': 'Odoo S.A.',
    'license': 'LGPL-3',
}
