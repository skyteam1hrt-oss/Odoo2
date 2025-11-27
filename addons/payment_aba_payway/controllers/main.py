# Part of Odoo. See LICENSE file for full copyright and licensing details.

import logging
import pprint

from odoo import http
from odoo.http import request

_logger = logging.getLogger(__name__)


class PaywayController(http.Controller):
    _webhook_url = '/payment/payway/webhook'

    @http.route(_webhook_url, type='jsonrpc', auth='public', methods=['POST'])
    def payway_webhook(self):
        data = request.get_json_data()
        _logger.info("Notification received from PayWay with data:\n%s", pprint.pformat(data))
        tx_sudo = request.env['payment.transaction'].sudo()._search_by_reference('aba_payway', data)
        if tx_sudo:
            tx_sudo._process('aba_payway', data)
