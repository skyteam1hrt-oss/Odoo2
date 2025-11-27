# Part of Odoo. See LICENSE file for full copyright and licensing details.

{
    "name": "Cloud Storage Migration",
    "summary": """Migrate local attachments to cloud storage""",
    "category": "Technical Settings",
    "version": "1.0",
    "depends": ["cloud_storage"],
    "data": [
        "security/ir.model.access.csv",
        "data/ir_cron.xml",
        "views/cloud_storage_migration_report_views.xml",
        "views/settings.xml",
    ],
    'license': 'LGPL-3',
}
