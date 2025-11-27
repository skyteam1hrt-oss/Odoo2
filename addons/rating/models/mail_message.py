# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, fields, models
from odoo.fields import Domain
from odoo.addons.mail.tools.discuss import Store


class MailMessage(models.Model):
    _inherit = 'mail.message'

    rating_ids = fields.One2many("rating.rating", "message_id", string="Related ratings")
    rating_id = fields.Many2one("rating.rating", compute="_compute_rating_id")
    rating_value = fields.Float(
        'Rating Value', compute='_compute_rating_value', compute_sudo=True,
        store=False, search='_search_rating_value')

    @api.depends("rating_ids.consumed")
    def _compute_rating_id(self):
        for message in self:
            message.rating_id = message.rating_ids.filtered(lambda rating: rating.consumed).sorted(
                "create_date", reverse=True
            )[:1]

    @api.depends('rating_ids', 'rating_ids.rating')
    def _compute_rating_value(self):
        for message in self:
            message.rating_value = message.rating_id.rating if message.rating_id else 0.0

    def _search_rating_value(self, operator, operand):
        if operator in Domain.NEGATIVE_OPERATORS:
            return NotImplemented
        ratings = self.env['rating.rating'].sudo()._search([
            ('rating', operator, operand),
            ('message_id', '!=', False),
            ('consumed', '=', True),
        ])
        domain = Domain("id", "in", ratings.subselect("message_id"))
        if operator == "in" and 0 in operand:
            return domain | Domain("rating_ids", "=", False)
        return domain

    def _store_defaults(self, res: Store.FieldList, **kwargs):
        super()._store_defaults(res, **kwargs)
        # sudo: mail.message - guest and portal user can receive rating of accessible message
        res.one("rating_id", self.env["rating.rating"]._store_defaults, sudo=True)
        records_by_model_name = res.records._records_by_model_name()

        def record_fields(res: Store.FieldList):
            res.extend(["rating_avg", "rating_count"])
            if res.records._allow_publish_rating_stats():
                res.attr("rating_stats", res.records._rating_get_stats_per_record().get)

        res.many(
            "records",
            record_fields,
            as_thread=True,
            only_data=True,
            value=lambda m: records_by_model_name.get(m.model),
            predicate=lambda m: (
                (record := records_by_model_name.get(m.model))
                and issubclass(self.pool[record._name], self.pool["rating.mixin"])
                and record._has_field_access(record._fields["rating_avg"], "read")
            ),
        )

    def _is_empty(self):
        return super()._is_empty() and not self.rating_id
