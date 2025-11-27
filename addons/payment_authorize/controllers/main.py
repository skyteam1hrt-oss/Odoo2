# Part of Odoo. See LICENSE file for full copyright and licensing details.

import hashlib
import hmac
import pprint

from werkzeug.exceptions import Forbidden

from odoo import _, http
from odoo.exceptions import ValidationError
from odoo.http import request

from odoo.addons.payment import utils as payment_utils
from odoo.addons.payment.logging import get_payment_logger
from odoo.addons.payment_authorize import const

_logger = get_payment_logger(__name__)


class AuthorizeController(http.Controller):
    _return_url = '/payment/authorize/return'
    _webhook_url = '/payment/authorize/webhook'

    @http.route('/payment/authorize/payment', type='jsonrpc', auth='public')
    def authorize_payment(self, reference, partner_id, access_token, opaque_data):
        """ Make a payment request and handle the response.

        :param str reference: The reference of the transaction
        :param int partner_id: The partner making the transaction, as a `res.partner` id
        :param str access_token: The access token used to verify the provided values
        :param dict opaque_data: The payment details obfuscated by Authorize.Net
        :return: None
        """
        # Check that the transaction details have not been altered
        if not payment_utils.check_access_token(access_token, reference, partner_id):
            raise ValidationError(_("Received tampered payment request data."))

        # Send the payment request to Authorize.Net.
        tx_sudo = request.env['payment.transaction'].sudo().search([('reference', '=', reference)])
        response_content = tx_sudo._authorize_create_transaction_request(opaque_data)

        # Handle the payment request response
        _logger.info(
            "Payment request response for transaction %s:\n%s",
            reference, pprint.pformat(response_content)
        )
        tx_sudo._process('authorize', {'response': response_content})

    @http.route(_return_url, type='http', auth='public', methods=['GET', 'POST'], csrf=False)
    def authorize_return_from_redirect(self, **data):
        """Process the data returned by Authorize.Net after redirection.

        :param dict data: The feedback data
        :return: Redirect to payment status page
        :rtype: werkzeug.wrappers.Response
        """
        _logger.info("Handling redirection from Authorize.Net with data:\n%s", pprint.pformat(data))

        # Retrieve the transaction based on the feedback data
        tx_sudo = request.env['payment.transaction'].sudo()._get_tx_from_notification_data(
            'authorize', data
        )

        # Fetch the status of the transaction
        response_content = tx_sudo._authorize_get_transaction_status()

        # Process the transaction
        reference = dict(data).get('referenceId') or tx_sudo.reference
        _logger.info(
            "Retrieved status of transaction with reference %s:\n%s",
            reference, pprint.pformat(response_content)
        )
        tx_sudo._process('authorize', {'response': response_content})

        return request.redirect('/payment/status')

    @http.route(_webhook_url, type='http', auth='public', methods=['POST'], csrf=False)
    def authorize_webhook(self):
        """Process the notification data sent by Authorize.Net to the webhook.

        See https://developer.authorize.net/api/reference/features/webhooks.html

        :return: An HTTP 200 response to acknowledge the notification
        :rtype: werkzeug.wrappers.Response
        """
        data = request.get_json_data()
        _logger.info("Notification received from Authorize.Net with data:\n%s", pprint.pformat(data))

        try:
            self._verify_notification_origin(data)
            notification_id = data.get('notificationId')
            payload = data.get('payload', {})
            trans_id = payload.get('id')
            event_type = data.get('eventType')

            if not trans_id:
                _logger.warning("Webhook notification missing transaction ID")
                return request.make_response('', status=200)

            if notification_id:
                cache_key = f'auth_webhook_{notification_id}'
                if request.env.registry.get(cache_key):
                    _logger.info("Notification %s already processed (duplicate)", notification_id)
                    return request.make_response('', status=200)
                request.env.registry[cache_key] = True

            # Validate that we handle this event type
            if event_type and event_type not in const.WEBHOOK_HANDLED_EVENTS:
                _logger.info("Received unhandled webhook event type: %s", event_type)
                return request.make_response('', status=200)

            tx_sudo = request.env['payment.transaction'].sudo().search([
                ('provider_code', '=', 'authorize'),
                ('provider_reference', '=', trans_id),
            ], limit=1)

            if not tx_sudo:
                _logger.info(
                    "Received webhook for unknown transaction %s, possibly created outside Odoo",
                    trans_id
                )
                return request.make_response('', status=200)

            tx_sudo._process('authorize', data)
            _logger.info("Successfully processed webhook for transaction %s", trans_id)

        except Forbidden:
            _logger.warning("Webhook signature verification failed")
            return request.make_response('', status=200)
        except Exception:
            _logger.exception("Unable to handle the notification data; skipping to acknowledge.")

        return request.make_response('', status=200)

    @staticmethod
    def _verify_notification_origin(notification_data):
        """Check that the notification was sent by Authorize.Net.

        :param dict notification_data: The notification data
        :return: None
        :raise Forbidden: If the notification origin can't be verified
        """
        # Get the signature from the X-ANET-Signature header
        signature_header = request.httprequest.headers.get('X-ANET-Signature')
        if not signature_header:
            _logger.warning("Notification received without signature header")
            raise Forbidden()

        # Extract the signature (format: "sha512=<signature>")
        if not signature_header.startswith('sha512='):
            _logger.warning("Invalid signature format: %s", signature_header)
            raise Forbidden()

        received_signature = signature_header.split('=', 1)[1].upper()

        # Get the signature key from the provider
        payload = notification_data.get('payload', {})
        trans_id = payload.get('id')

        if not trans_id:
            _logger.warning("Cannot verify signature: missing transaction ID")
            raise Forbidden()

        # All providers for the same account should have the same signature key
        provider = request.env['payment.provider'].sudo().search([
            ('code', '=', 'authorize'),
            ('state', 'in', ['enabled', 'test'])
        ], limit=1)

        if not provider:
            _logger.warning("No Authorize.Net provider found for signature verification")
            raise Forbidden()

        signature_key = provider.authorize_signature_key
        if not signature_key or not signature_key.strip():
            _logger.warning("No signature key configured for Authorize.Net provider")
            raise Forbidden()

        # Verify the HMAC-SHA512 signature
        raw_body = request.httprequest.get_data()
        expected_signature = hmac.new(
            signature_key.encode('utf-8'),
            raw_body,
            hashlib.sha512
        ).hexdigest().upper()

        if not hmac.compare_digest(expected_signature, received_signature):
            _logger.warning("Invalid webhook signature")
            raise Forbidden()

        _logger.info("Webhook signature verified successfully")
