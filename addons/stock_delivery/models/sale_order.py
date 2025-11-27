# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _, fields, models
from odoo.fields import Domain


class SaleOrder(models.Model):
    _inherit = 'sale.order'

    pending_delivery_transaction_ids = fields.Many2many(
        comodel_name='payment.transaction', compute='_compute_pending_delivery_transaction_ids',
    )
    has_pending_delivery_payment = fields.Boolean(compute='_compute_has_pending_delivery_payment')
    amount_at_delivery = fields.Monetary(compute='_compute_amount_at_delivery')

    def _compute_pending_delivery_transaction_ids(self):
        payment_methods_at_delivery_domain = self._get_payment_methods_at_delivery_domain()
        predicate = Domain([
            ('payment_method_id', 'any', payment_methods_at_delivery_domain),
            ('state', '=', 'pending'),
        ])._as_predicate(self.transaction_ids)

        for order in self:
            order.pending_delivery_transaction_ids = order.transaction_ids.filtered(predicate)

    def _get_payment_methods_at_delivery_domain(self):
        return Domain('code', '=', 'cash_on_delivery')

    def _compute_has_pending_delivery_payment(self):
        for order in self:
            order.has_pending_delivery_payment = bool(order.pending_delivery_transaction_ids)

    def _compute_amount_at_delivery(self):
        for order in self:
            order.amount_at_delivery = sum(order.pending_delivery_transaction_ids.mapped('amount'))

    def action_collect_delivery_payment(self):
        self.pending_delivery_transaction_ids._set_done(
            state_message=self.env._("Payment collected on delivery."),
        )
        self.pending_delivery_transaction_ids._post_process()
        return {
            'type': 'ir.actions.client',
            'tag': 'display_notification',
            'params': {
                'message': self.env._("The payment was collected successfully!"),
                'type': 'success',
                'next': {'type': 'ir.actions.client', 'tag': 'soft_reload'},
            },
        }

    def set_delivery_line(self, carrier, amount):
        res = super().set_delivery_line(carrier, amount)
        for order in self:
            if order.state != 'sale':
                continue
            pending_deliveries = order.picking_ids.filtered(
                lambda p: p.state not in ('done', 'cancel')
                          and not any(m.origin_returned_move_id for m in p.move_ids)
            )
            pending_deliveries.carrier_id = carrier.id
        return res

    def _create_delivery_line(self, carrier, price_unit):
        sol = super()._create_delivery_line(carrier, price_unit)
        context = {}
        if self.partner_id:
            # set delivery detail in the customer language
            context['lang'] = self.partner_id.lang
        if carrier.invoice_policy == 'real':
            sol.update({
                'price_unit': 0,
                'name': _(
                    "%(name)s (Estimated Cost: %(cost)s)",
                    name=sol["name"],
                    cost=self.currency_id.format(price_unit),
                ),
            })
        del context
        return sol

    # to remove in master
    def _format_currency_amount(self, amount):
        pre = post = u''
        if self.currency_id.position == 'before':
            pre = u'{symbol}\N{NO-BREAK SPACE}'.format(symbol=self.currency_id.symbol or '')
        else:
            post = u'\N{NO-BREAK SPACE}{symbol}'.format(symbol=self.currency_id.symbol or '')
        return u' {pre}{0}{post}'.format(amount, pre=pre, post=post)


class SaleOrderLine(models.Model):
    _inherit = 'sale.order.line'

    def _prepare_procurement_values(self):
        values = super()._prepare_procurement_values()
        if not values.get("route_ids") and self.order_id.carrier_id.route_ids:
            values['route_ids'] = self.order_id.carrier_id.route_ids
        return values
