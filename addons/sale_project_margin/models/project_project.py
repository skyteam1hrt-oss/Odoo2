from odoo import models


class ProjectProject(models.Model):
    _inherit = 'project.project'

    def action_actual_margin(self):
        pass

    def action_projected_margin(self):
        pass

    def action_budget_spent(self):
        pass
