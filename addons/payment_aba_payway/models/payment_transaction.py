# Part of Odoo. See LICENSE file for full copyright and licensing details.

import logging
from datetime import datetime

from odoo.addons.payment import utils as payment_utils
from odoo.addons.payment_aba_payway import const
from odoo.addons.payment_aba_payway.controllers.main import PaywayController

from odoo import _, models, api
from odoo.tools.urls import urljoin

_logger = logging.getLogger(__name__)


class PaymentTransaction(models.Model):
    _inherit = 'payment.transaction'

    @api.model
    def _compute_reference(self, provider_code, prefix=None, separator="-", **kwargs):
        """Override of `payment` to ensure that PayWay requirements for references are satisfied.

        PayWay requirements for references are as follows:
        - References must be unique at provider level for a given merchant account.
          This is satisfied by singularizing the prefix with the current datetime. If two
          transactions are created simultaneously, `_compute_reference` ensures the uniqueness of
          references by suffixing a sequence number.
        - References must be at most 20 characters long.

        :param str provider_code: The code of the provider handling the transaction.
        :param str prefix: The custom prefix used to compute the full reference.
        :param str separator: The custom separator used to separate the prefix from the suffix.
        :return: The unique reference for the transaction.
        :rtype: str
        """
        if provider_code == 'aba_payway':
            prefix = payment_utils.singularize_reference_prefix(separator=separator, max_length=20)

        return super()._compute_reference(provider_code, prefix=prefix, separator=separator, **kwargs)

    def _get_specific_processing_values(self, processing_values):
        """Override of payment to return ABA PayWay specific rendering values.

        Note: self.ensure_one() from `_get_processing_values`

        :param dict processing_values: The generic processing values of the transaction
        :return: The dict of provider-specific processing values
        :rtype: dict
        """
        if self.provider_code != 'aba_payway':
            return super()._get_specific_processing_values(processing_values)

        base_url = self.provider_id.get_base_url()
        partner_first_name, partner_last_name = payment_utils.split_partner_name(self.partner_name)

        rendering_values = {
            'merchant_id': self.provider_id.payway_merchant_id,
            'form_url': urljoin(self.provider_id._payway_get_api_url(), '/api/payment-gateway/v1/payments/purchase'),
            'tran_id': self.reference,
            'req_time': datetime.now().strftime('%Y%m%d%H%M%S'),
            'lifetime': 3,
            'firstname': partner_first_name or '',
            'lastname': partner_last_name or '',
            'email': (
                self.partner_email
                if self.partner_email and len(self.partner_email) <= 50
                else ''
            ),
            'phone': self.partner_phone and self.partner_phone[:20] or '',
            'type': 'purchase',
            'payment_option': const.PAYMENT_METHODS_MAPPING.get(
                self.payment_method_id.code,
                self.payment_method_id.code
            ),
            'amount': str(payment_utils.to_minor_currency_units(
                self.amount,
                self.currency_id,
                const.CURRENCY_DECIMALS.get(self.currency_id.name)
            )),
            'payment_gate': 0,
            'currency': self.currency_id.name,
            'skip_success_page': 1,
            'return_url': urljoin(base_url, PaywayController._webhook_url),
            'continue_success_url': urljoin(base_url, '/payment/status'),
        }
        rendering_values.update({'hash': self.provider_id._payway_calculate_signature(rendering_values)})
        return rendering_values

    @api.model
    def _extract_reference(self, provider_code, payment_data):
        """Override of `payment` to extract the reference from the payment data."""
        if provider_code != "aba_payway":
            return super()._extract_reference(provider_code, payment_data)

        return payment_data.get("tran_id")

    def _extract_amount_data(self, payment_data):
        """Override of `payment` to extract the amount and currency from the payment data."""
        if self.provider_code != "aba_payway":
            return super()._extract_amount_data(payment_data)

        return None

    def _apply_updates(self, payment_data):
        """Override of `payment` to update the transaction based on the payment data."""
        if self.provider_code != 'aba_payway':
            return super()._apply_updates(payment_data)

        if self.state == 'done':
            # This is necessary because there are no transaction signature checks for incoming webhook notifications.
            # Hence, transaction processing can be triggered several times by manually calling the webhook endpoint.
            return None

        tran_id = payment_data.get('tran_id', '')
        response = self.provider_id._payway_api_check_transaction(tran_id)
        status_code = response['status']['code']
        status_msg = response['status']['message']

        if status_code != '00':
            self._set_error(_("An error occurred (return code %(status_code)s; return message %(status_msg)s).",
                              status_code=status_code, status_msg=status_msg))

        return_code = int(response['data']['payment_status_code'])
        self.provider_reference = response['data']['apv']

        if return_code in const.SUCCESS_CODE_MAPPING["done"]:
            self._set_done()
        elif return_code in const.SUCCESS_CODE_MAPPING["pending"]:
            self._set_pending()
        else:
            self._set_error(_("An error occurred (return code %(status_code)s; return message %(status_msg)s).",
                              status_code=status_code, status_msg=status_msg))
