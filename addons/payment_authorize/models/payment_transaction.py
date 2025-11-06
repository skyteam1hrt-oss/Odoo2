# Part of Odoo. See LICENSE file for full copyright and licensing details.

import pprint

from odoo import _, models

from odoo.addons.payment import utils as payment_utils
from odoo.addons.payment.logging import get_payment_logger
from odoo.addons.payment_authorize import const
from odoo.addons.payment_authorize.models.authorize_request import AuthorizeAPI

_logger = get_payment_logger(__name__)


class PaymentTransaction(models.Model):
    _inherit = 'payment.transaction'

    def _get_specific_processing_values(self, processing_values):
        """ Override of payment to return an access token as provider-specific processing values.

        Note: self.ensure_one() from `_get_processing_values`

        :param dict processing_values: The generic processing values of the transaction
        :return: The dict of provider-specific processing values
        :rtype: dict
        """
        if self.provider_code != 'authorize':
            return super()._get_specific_processing_values(processing_values)

        return {
            'access_token': payment_utils.generate_access_token(
                processing_values['reference'], processing_values['partner_id']
            )
        }

    def _authorize_create_transaction_request(self, opaque_data):
        """ Create an Authorize.Net payment transaction request.

        Note: self.ensure_one()

        :param dict opaque_data: The payment details obfuscated by Authorize.Net
        :return:
        """
        self.ensure_one()

        authorize_API = AuthorizeAPI(self.provider_id)
        if self.provider_id.capture_manually or self.operation == 'validation':
            return authorize_API.authorize(self, opaque_data=opaque_data)
        else:
            return authorize_API.auth_and_capture(self, opaque_data=opaque_data)

    def _send_payment_request(self):
        """Override of `payment` to send a payment request to Authorize."""
        if self.provider_code != 'authorize':
            return super()._send_payment_request()

        authorize_API = AuthorizeAPI(self.provider_id)
        if self.provider_id.capture_manually:
            res_content = authorize_API.authorize(self, token=self.token_id)
            _logger.info(
                "authorize request response for transaction %s:\n%s",
                self.reference, pprint.pformat(res_content)
            )
        else:
            res_content = authorize_API.auth_and_capture(self, token=self.token_id)
            _logger.info(
                "auth_and_capture request response for transaction %s:\n%s",
                self.reference, pprint.pformat(res_content)
            )
        self._process('authorize', {'response': res_content})

    def _send_refund_request(self):
        """Override of `payment` to send a refund request to Authorize."""
        if self.provider_code != 'authorize':
            return super()._send_refund_request()

        authorize_api = AuthorizeAPI(self.provider_id)
        tx_details = authorize_api.get_transaction_details(
            self.source_transaction_id.provider_reference
        )
        if 'err_code' in tx_details:  # Could not retrieve the transaction details.
            self._set_error(_(
                "Could not retrieve the transaction details. (error code: %(error_code)s; error_details: %(error_message)s)",
                error_code=tx_details['err_code'], error_message=tx_details.get('err_msg'),
            ))
            return

        tx_status = tx_details.get('transaction', {}).get('transactionStatus')
        if tx_status in const.TRANSACTION_STATUS_MAPPING['voided']:
            # The payment has been voided from Authorize.net side before we could refund it.
            self._set_canceled(extra_allowed_states=('done',))
        elif tx_status in const.TRANSACTION_STATUS_MAPPING['refunded']:
            # The payment has been refunded from Authorize.net side before we could refund it. We
            # create a refund tx on Odoo to reflect the move of the funds.
            self._set_done()
            # Immediately post-process the transaction as the post-processing will not be
            # triggered by a customer browsing the transaction from the portal.
            self.env.ref('payment.cron_post_process_payment_tx')._trigger()
        elif any(tx_status in const.TRANSACTION_STATUS_MAPPING[k] for k in ('authorized', 'captured')):
            if tx_status in const.TRANSACTION_STATUS_MAPPING['authorized']:
                # The payment has not been settled on Authorize.net yet. It must be voided rather
                # than refunded. Since the funds have not moved yet, we don't create a refund tx.
                res_content = authorize_api.void(self.source_transaction_id.provider_reference)
            else:
                # The payment has been settled on Authorize.net side. We can refund it.
                rounded_amount = round(self.amount, self.currency_id.decimal_places)
                res_content = authorize_api.refund(
                    self.provider_reference, rounded_amount, tx_details
                )
            _logger.info(
                "refund request response for transaction %s:\n%s",
                self.reference, pprint.pformat(res_content)
            )
            data = {'reference': self.reference, 'response': res_content}
            self._process('authorize', data)
        else:
            err_msg = _(
                "The transaction is not in a status to be refunded."
                " (status: %(status)s, details: %(message)s)",
                status=tx_status, message=tx_details.get('messages', {}).get('message'),
            )
            _logger.warning(err_msg)
            self._set_error(err_msg)

    def _send_capture_request(self):
        """Override of `payment` to send a capture request to Authorize."""
        if self.provider_code != 'authorize':
            return super()._send_capture_request()

        authorize_API = AuthorizeAPI(self.provider_id)
        rounded_amount = round(self.amount, self.currency_id.decimal_places)
        res_content = authorize_API.capture(
            self.source_transaction_id.provider_reference, rounded_amount
        )
        _logger.info(
            "capture request response for transaction %s:\n%s",
            self.reference, pprint.pformat(res_content)
        )
        self._process('authorize', {'response': res_content})

    def _send_void_request(self):
        """Override of `payment` to send a void request to Authorize."""
        if self.provider_code != 'authorize':
            return super()._send_void_request()

        authorize_API = AuthorizeAPI(self.provider_id)
        res_content = authorize_API.void(self.provider_reference)
        _logger.info(
            "void request response for transaction %s:\n%s",
            self.reference, pprint.pformat(res_content)
        )
        self._process('authorize', {'response': res_content})

    def _extract_amount_data(self, payment_data):
        """Override of `payment` to extract the amount and currency from the payment data."""
        if self.provider_code != 'authorize':
            return super()._extract_amount_data(payment_data)

        if 'eventType' in payment_data:
            return None

        tx_details = AuthorizeAPI(self.provider_id).get_transaction_details(
            payment_data.get('response', {}).get('x_trans_id')
        )
        if tx_details.get('err_code'):
            return None

        amount = tx_details.get('transaction', {}).get('authAmount')
        if not amount:
            return None

        # Authorize supports only one currency per account.
        currency = self.provider_id.available_currency_ids  # The currency has not been removed from the provider.
        return {
            'amount': float(amount),
            'currency_code': currency.name,
        }

    def _authorize_get_transaction_status(self):
        """Get transaction status from Authorize.Net.

        :return: Transaction details from Authorize.Net
        :rtype: dict
        """
        self.ensure_one()
        authorize_api = AuthorizeAPI(self.provider_id)
        tx_details = authorize_api.get_transaction_details(self.provider_reference)

        if tx_details.get('err_code'):
            _logger.warning(
                "Could not retrieve transaction status for %s: %s",
                self.provider_reference, tx_details.get('err_msg')
            )
            return {}

        transaction_data = tx_details.get('transaction', {})
        response_code = transaction_data.get('responseCode')

        return {
            'x_response_code': response_code,
            'x_trans_id': self.provider_reference,
            'x_type': self._determine_transaction_type(transaction_data),
            'x_response_reason_text': transaction_data.get('responseReasonDescription', ''),
            'payment_method_code': transaction_data.get('payment', {}).get('creditCard', {}).get('cardType', ''),
        }

    def _extract_token_values(self, payment_data):
        """Override of `payment` to extract the token values from the payment data."""
        if self.provider_code != 'authorize':
            return super()._extract_token_values(payment_data)

        if self.token_id:
            return {}

        authorize_API = AuthorizeAPI(self.provider_id)
        cust_profile = authorize_API.create_customer_profile(
            self.partner_id, self.provider_reference
        )
        _logger.info(
            "create_customer_profile request response for transaction %s:\n%s",
            self.reference, pprint.pformat(cust_profile)
        )
        if not cust_profile or 'payment_profile_id' not in cust_profile:  # Failed to fetch data.
            return {}

        return {
            'payment_details': cust_profile.get('payment_details'),
            'provider_ref': cust_profile['payment_profile_id'],
            'authorize_profile': cust_profile.get('profile_id'),
        }

    # ============================================================================
    # WEBHOOK PROCESSING METHODS
    # ============================================================================

    def _process(self, provider_code, notification_data):
        """Override of `payment` to handle webhook notifications properly.

        The parent class calls both _process_notification_data() AND _apply_updates()
        with the raw notification data. For webhooks, we only want _process_notification_data()
        to handle everything, so we need to prevent the duplicate _apply_updates() call.

        :param str provider_code: The code of the provider that handled the transaction.
        :param dict notification_data: The notification data sent by the provider.
        :return: None
        """
        if self.provider_code != 'authorize':
            return super()._process(provider_code, notification_data)

        is_webhook = 'eventType' in notification_data

        if is_webhook:
            self._process_notification_data(notification_data)
        else:
            super()._process(provider_code, notification_data)

    def _process_notification_data(self, notification_data):
        """ Override of `payment` to process the transaction based on Authorize.Net data.

        Note: self.ensure_one()

        :param dict notification_data: The notification data sent by the provider.
        :return: None
        """
        if self.provider_code != 'authorize':
            super()._process_notification_data(notification_data)
            return

        event_type = notification_data.get('eventType')
        if event_type:
            self._process_webhook_event(notification_data)
        else:
            super()._process_notification_data(notification_data)

    def _get_tx_from_notification_data(self, provider_code, notification_data):
        """Override of `payment` to find transaction from Authorize.Net data."""
        tx = super()._get_tx_from_notification_data(provider_code, notification_data)
        if provider_code != 'authorize' or tx:
            return tx

        reference = notification_data.get('referenceId')
        if reference:
            tx = self.search([('reference', '=', reference), ('provider_code', '=', 'authorize')])
        return tx

    def _process_webhook_event(self, notification_data):
        """Process webhook event from Authorize.Net.

        :param dict notification_data: The webhook notification data
        :return: None
        """
        if self.state in ('done', 'cancel', 'error'):
            _logger.info(
                "Skipping webhook for %s - already in final state '%s'",
                self.reference, self.state
            )
            return

        event_type = notification_data.get('eventType')
        payload = notification_data.get('payload', {})

        _logger.info(
            "Processing Authorize.Net webhook event '%s' for transaction %s",
            event_type, self.reference
        )

        # Handle fraud review events
        if event_type == 'net.authorize.payment.fraud.held':
            self._set_pending(state_message=_("Transaction held for fraud review"))
            _logger.info("Transaction %s held for fraud review", self.reference)
            return

        elif event_type == 'net.authorize.payment.fraud.declined':
            self._set_canceled(state_message=_("Transaction declined after fraud review"))
            _logger.info("Transaction %s declined after fraud review", self.reference)
            return

        # Handle standard transaction events
        elif event_type in const.WEBHOOK_HANDLED_EVENTS:
            trans_id = payload.get('id')
            self._fetch_and_process_transaction_details(trans_id, payload)
        else:
            _logger.warning("Unhandled webhook event type: %s", event_type)
            self._set_error(
                state_message=_("Received unhandled webhook event: %s", event_type)
            )

    def _fetch_and_process_transaction_details(self, trans_id, notification_payload=None):
        """Fetch transaction details from Authorize.Net and process them.

        :param str trans_id: The Authorize.Net transaction ID
        :param dict notification_payload: Optional webhook payload data
        :return: None
        """
        if notification_payload:
            try:
                response_code = int(notification_payload.get('responseCode', 0))
            except (ValueError, TypeError):
                response_code = 0
            transaction_type = notification_payload.get('transactionType', '')

            response_data = {
                'x_response_code': response_code,
                'x_trans_id': trans_id,
                'x_type': self._determine_transaction_type({'transactionType': transaction_type}),
                'x_response_reason_text': notification_payload.get('responseReasonDescription', ''),
                'payment_method_code': notification_payload.get('payment', {}).get('creditCard', {}).get('cardType', ''),
            }

            _logger.info(
                "Processing transaction %s from webhook payload: response_code=%s, type=%s",
                trans_id, response_code, response_data['x_type']
            )
        else:
            authorize_api = AuthorizeAPI(self.provider_id)
            tx_details = authorize_api.get_transaction_details(trans_id)

            if tx_details.get('err_code'):
                _logger.warning(
                    "Could not retrieve transaction details for %s: %s",
                    trans_id, tx_details.get('err_msg')
                )
                self._set_error(
                    state_message=_("Failed to retrieve transaction details: %s", tx_details.get('err_msg'))
                )
                return

            transaction_data = tx_details.get('transaction', {})
            try:
                response_code = int(transaction_data.get('responseCode', 0))
            except (ValueError, TypeError):
                response_code = 0

            response_data = {
                'x_response_code': response_code,
                'x_trans_id': trans_id,
                'x_type': self._determine_transaction_type(transaction_data),
                'x_response_reason_text': transaction_data.get('responseReasonDescription', ''),
                'payment_method_code': transaction_data.get('payment', {}).get('creditCard', {}).get('cardType', ''),
            }

            _logger.info(
                "Processing transaction %s from API: response_code=%s, type=%s",
                trans_id, response_code, response_data['x_type']
            )

        try:
            self._apply_updates({'response': response_data})
            _logger.info("Successfully processed transaction %s", trans_id)
        except Exception as e:
            _logger.exception("Failed to process transaction %s", trans_id)
            self._set_error(state_message=_("Failed to process transaction: %s", str(e)))

    def _determine_transaction_type(self, transaction_data):
        """Determine the transaction type from transaction data.

        :param dict transaction_data: The transaction data from Authorize.Net
        :return: The transaction type
        :rtype: str
        """
        transaction_type = transaction_data.get('transactionType')
        type_mapping = {
            'authOnlyTransaction': 'auth_only',
            'authCaptureTransaction': 'auth_capture',
            'priorAuthCaptureTransaction': 'prior_auth_capture',
            'captureOnlyTransaction': 'capture',
            'refundTransaction': 'refund',
            'voidTransaction': 'void',
        }

        return type_mapping.get(transaction_type, 'auth_capture')

    def _apply_updates(self, payment_data):
        """Override of `payment` to update the transaction based on the payment data.

        :param dict payment_data: The payment data
        :return: None
        """
        if self.provider_code != 'authorize':
            return super()._apply_updates(payment_data)

        response_content = payment_data.get('response')
        if not response_content:
            _logger.warning(
                "Received payment data without 'response' key for transaction %s: %s",
                self.reference, payment_data
            )
            return

        # Update the provider reference
        self.provider_reference = response_content.get('x_trans_id')
        payment_method_code = response_content.get('payment_method_code', '').lower()
        payment_method = self.env['payment.method']._get_from_code(
            payment_method_code, mapping=const.PAYMENT_METHODS_MAPPING
        )
        self.payment_method_id = payment_method or self.payment_method_id

        # Extract response code and status
        try:
            status_code = int(response_content.get('x_response_code', 0))
        except (ValueError, TypeError):
            status_code = 0
        transaction_type = response_content.get('x_type', 'auth_capture')

        _logger.info(
            "Processing transaction %s: status_code=%s, type=%s",
            self.reference, status_code, transaction_type
        )

        # Handle response based on status code
        if status_code == 1:  # Approved
            if transaction_type == 'auth_capture':
                self._set_done()
                _logger.info("Transaction %s approved and captured", self.reference)

            elif transaction_type == 'auth_only':
                self._set_authorized()
                if self.operation == 'validation':
                    self._void()
                _logger.info("Transaction %s authorized", self.reference)

            elif transaction_type in ('prior_auth_capture', 'capture'):
                self._set_done()
                _logger.info("Transaction %s captured", self.reference)

            elif transaction_type == 'void':
                if self.operation == 'validation':
                    self._set_done()
                else:
                    self._set_canceled(extra_allowed_states=('done',))
                _logger.info("Transaction %s voided", self.reference)

            elif transaction_type == 'refund':
                self._set_done()
                self.env.ref('payment.cron_post_process_payment_tx')._trigger()
                _logger.info("Refund transaction %s completed", self.reference)

        elif status_code == 2:  # Declined
            error_code = response_content.get('x_response_reason_code')
            self._set_canceled(state_message=_(
                "Transaction declined with code %(error)s: %(reason)s",
                error=error_code,
                reason=response_content.get('x_response_reason_text', '')
            ))
            _logger.info("Transaction %s declined: %s", self.reference, error_code)

        elif status_code == 3:  # Error
            error_code = response_content.get('x_response_reason_code')
            self._set_error(state_message=_(
                "Error processing transaction (code %(error)s): %(reason)s",
                error=error_code,
                reason=response_content.get('x_response_reason_text', '')
            ))
            _logger.warning("Transaction %s error: %s", self.reference, error_code)

        elif status_code == 4:  # Held for review
            self._set_pending(state_message=_("Transaction held for review"))
            _logger.info("Transaction %s held for review", self.reference)

        else:
            _logger.warning(
                "Received unknown status code %s for transaction %s",
                status_code, self.reference
            )
            self._set_error(state_message=_(
                "Received data with unknown status code: %(status)s",
                status=status_code
            ))
