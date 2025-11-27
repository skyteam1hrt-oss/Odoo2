from odoo import fields, models


class HrWorkLocation(models.Model):
    _inherit = "hr.work.location"

    workplace_latitude = fields.Float(string="Workplace latitude", digits=(10, 7), readonly=True)
    workplace_longitude = fields.Float(string="Workplace Longitude", digits=(10, 7), readonly=True)
    workplace_radius = fields.Float(string="Workplace Radius", default=0.0, required=True)

    def open_workplace_location_map(self):
        # Opens the map popup to select location
        return {
            "type": "ir.actions.client",
            "tag": "open_workplace_location_map",
            "target": "new",
            "name": "Select the Workplace Location",
            "context": {
                "footer": False,
            },
        }
