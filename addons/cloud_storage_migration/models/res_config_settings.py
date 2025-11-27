# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import models, fields


class CloudStorageMigrationSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    cloud_storage_migration_progress = fields.Integer(
        string='Migration Progress',
        help='Shows the progress of cloud storage migration (current/total)',
    )

    def get_values(self):
        res = super().get_values()
        res['cloud_storage_migration_progress'] = self.env['cloud.storage.migration.report'].get_progress()
        return res
