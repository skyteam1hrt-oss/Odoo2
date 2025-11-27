# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, fields, models
from odoo.fields import Domain


class MaintenanceEquipment(models.Model):
    _inherit = 'maintenance.equipment'

    equipment_assign_to = fields.Selection(selection_add=[('vehicle', 'Vehicle')], required=True,
        ondelete={'vehicle': 'set other'}, default='vehicle')
    vehicle_id = fields.Many2one('fleet.vehicle', compute='_compute_equipment_assign_to_date',
        store=True, readonly=False, string="Vehicle", index='btree_not_null', tracking=True)
    is_assigned = fields.Boolean(compute='_compute_is_assigned', search='_search_is_assigned')

    @api.depends(lambda self: self._get_assign_fields() + ['equipment_assign_to'])
    def _compute_owner(self):
        parent_equipments = self.env['maintenance.equipment']
        for equipment in self:
            if equipment.equipment_assign_to == 'vehicle':
                equipment.owner_user_id = equipment.vehicle_id.manager_id.id or self.env.user.id
            elif equipment.equipment_assign_to == 'other':
                equipment.owner_user_id = self.env.user.id
            else:
                parent_equipments |= equipment
        if parent_equipments:
            super(MaintenanceEquipment, parent_equipments)._compute_owner()

    @api.depends('equipment_assign_to')
    def _compute_equipment_assign_to_date(self):
        parent_equipments = self.env['maintenance.equipment']
        assign_fields = self._get_assign_fields()
        today = fields.Date.context_today(self)
        for equipment in self:
            assign_to = equipment.equipment_assign_to
            values = dict.fromkeys(assign_fields, False)
            if assign_to == 'vehicle':
                values['vehicle_id'] = equipment.vehicle_id
            elif assign_to == 'other':
                values = {field: equipment[field] or False for field in assign_fields}
            else:
                parent_equipments |= equipment
                continue
            values['assign_date'] = today
            equipment.update(values)
        if parent_equipments:
            super(MaintenanceEquipment, parent_equipments)._compute_equipment_assign_to_date()

    @api.depends(lambda self: self._get_assign_fields())
    def _compute_is_assigned(self):
        assign_fields = self._get_assign_fields()
        for equipment in self:
            equipment.is_assigned = any(equipment[field] for field in assign_fields)

    def _get_assign_fields(self):
        return super()._get_assign_fields() + ['vehicle_id']

    def _search_is_assigned(self, operator, value):
        if operator not in ('=', '!=') or value not in (True, False):
            return NotImplemented

        assign_fields = self._get_assign_fields()
        is_assigned = (operator == "=") == value
        if is_assigned:
            return Domain.OR(Domain(field, "!=", False) for field in assign_fields)
        return Domain.AND(Domain(field, "=", False) for field in assign_fields)
