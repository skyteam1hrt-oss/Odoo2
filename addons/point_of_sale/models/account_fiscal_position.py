# Part of Odoo. See LICENSE file for full copyright and licensing details.
# Copyright (C) 2004-2008 PC Solutions (<http://pcsol.be>). All Rights Reserved
from odoo import models


class AccountFiscalPosition(models.Model):
    _inherit = 'account.fiscal.position'

    def action_archive(self):
        for config in self.env['pos.config'].search([('default_fiscal_position_id', 'in', self._ids)]):
            config.default_fiscal_position_id = False
        return super().action_archive()
