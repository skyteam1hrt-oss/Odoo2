# Part of Odoo. See LICENSE file for full copyright and licensing details.
import logging

from odoo import models, fields, tools, api
from odoo.addons.base.models.ir_module import assert_log_admin_access

_logger = logging.getLogger(__name__)


class CloudStorageMigrationReport(models.Model):
    _name = 'cloud.storage.migration.report'
    _description = 'Cloud Storage Migration Report'
    _auto = False
    _order = 'total_size DESC'

    res_model = fields.Char(string='Resource Model', readonly=True)
    total_size = fields.Integer(string='Total Size (MB)', help="Total size of all message attachments", readonly=True)
    max_size = fields.Integer(string='Max Size (MB)', help="Max size of the massage attachment", readonly=True)
    count = fields.Integer(string='Count', readonly=True)
    has_attachment_rel = fields.Boolean(string='Has Attachment Relation', help="Whether the model has a relational field to ir.attachment", compute='_compute_has_attachment_rel')
    to_migrate = fields.Boolean(string='To Migrate', help="Whether the model is marked for migration for cron job", compute='_compute_to_migrate')

    def init(self):
        """Initialize the SQL view for the cloud storage migration report."""
        tools.drop_view_if_exists(self.env.cr, self._table)
        # share logical id with ir_model
        query = """
            CREATE OR REPLACE VIEW %s AS (
                SELECT
                    im.id AS id,
                    grouped.res_model,
                    grouped.total_size,
                    grouped.max_size,
                    grouped.count
                FROM (
                    SELECT
                        ia.res_model,
                        SUM(ia.file_size) / 1000000 AS total_size,
                        MAX(ia.file_size) / 1000000 AS max_size,
                        COUNT(ia.id) AS count
                    FROM ir_attachment ia
                    INNER JOIN message_attachment_rel mar
                        ON mar.attachment_id = ia.id
                    WHERE ia.res_field IS NULL
                        AND ia.res_id IS NOT NULL
                        AND ia.file_size IS NOT NULL
                        AND ia.res_model IS NOT NULL
                        AND ia.type = 'binary'
                    GROUP BY ia.res_model
                ) AS grouped
                INNER JOIN ir_model im ON im.model = grouped.res_model
            )
        """ % self._table
        self.env.cr.execute(query)

    @api.depends('res_model')
    def _compute_has_attachment_rel(self):
        for record in self:
            model = self.env.get(record.res_model)
            record.has_attachment_rel = model and not any(
                f for f in model._fields.values() if f.relational and f.comodel_name == 'ir.attachment')

    def _compute_to_migrate(self):
        model_names = self.env['ir.config_parameter'].sudo().get_param('cloud_storage_migrate_models', '').split(',')
        model_names = {m_ for m in model_names if (m_ := m.strip()) and m_ in self.env}
        for record in self:
            record.to_migrate = record.res_model in model_names

    @assert_log_admin_access
    def action_migrate_to_cloud_storage(self):
        # this model is expected to have the same id as ir.model to avoid sql query
        model_names = self.env['ir.model'].browse(self.mapped('id')).mapped('model')
        self.env['ir.config_parameter'].set_param('cloud_storage_migrate_models', ','.join(model_names))
        self.env['ir.config_parameter'].set_param('cloud_storage_migrate_min_attachment_id', 0)
        max_attachment_id = self.env['ir.attachment'].sudo().search_fetch([], ['id'], limit=1, order='id desc').id or 1
        self.env['ir.config_parameter'].set_param('cloud_storage_migrate_max_attachment_id', max_attachment_id)

        cron = self.env.ref('cloud_storage_migration.ir_cron_manual_migrate_local_to_cloud_storage')
        self.env['ir.attachment']._cron_migrate_local_to_cloud_storage()
        return {
            'type': 'ir.actions.act_window',
            'res_model': 'ir.cron',
            'res_id': cron.id,
            'view_mode': 'form',
            'target': 'current',
        }

    def get_progress(self):
        max_attachment_id = int(self.env['ir.config_parameter'].get_param('cloud_storage_migrate_max_attachment_id', 1))
        self.env.cr.execute("SELECT value FROM ir_config_parameter WHERE key = 'cloud_storage_migrate_min_attachment_id'")
        min_attachment_id = int(self.env.cr.fetchone()[0]) if self.env.cr.rowcount else 0
        return min_attachment_id * 100 // max_attachment_id
