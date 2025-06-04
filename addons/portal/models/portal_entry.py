from odoo import fields, models


class PortalEntry(models.Model):
    _name = "portal.entry"
    _description = "Portal Entry"

    name = fields.Char(string="Title of Card")
    url = fields.Char(string="Target URL")
    description = fields.Text(string="Description of Card")
    image = fields.Binary(string="Image Card")
    placeholder_count = fields.Char(string="Placeholder Count")
    category = fields.Char(string="Category", default="common_category")
    show_in_portal = fields.Boolean("Show in Portal", default=True)
    is_config_card = fields.Boolean("Config Card", default=False)

    # Override me to add custom logic
    def should_show_portal_card(self):
        return self.is_config_card
