# Part of Odoo. See LICENSE file for full copyright and licensing details.

from unittest.mock import patch

from odoo.tests import tagged
from odoo.tools import mute_logger

from odoo.addons.payment.tests.http_common import PaymentHttpCommon
from odoo.addons.payment_mollie.controllers.main import MollieController
from odoo.addons.payment_mollie.tests.common import MollieCommon


@tagged('post_install', '-at_install')
class MollieTest(MollieCommon, PaymentHttpCommon):

    def test_payment_request_payload_values(self):
        tx = self._create_transaction(flow='redirect')

        payload = tx._mollie_prepare_payment_request_payload()

        self.assertDictEqual(payload['amount'], {'currency': 'EUR', 'value': '1111.11'})
        self.assertEqual(payload['description'], tx.reference)

    @mute_logger(
        'odoo.addons.payment_mollie.controllers.main',
        'odoo.addons.payment_mollie.models.payment_transaction',
    )
    def test_webhook_notification_confirms_transaction(self):
        """ Test the processing of a webhook notification. """
        tx = self._create_transaction('redirect')
        url = self._build_url(MollieController._webhook_url)
        with patch(
            'odoo.addons.payment.models.payment_provider.PaymentProvider._send_api_request',
            return_value={
                'status': 'paid',
                'amount': {'value': str(self.amount), 'currency': self.currency.name},
            },
        ):
            self._make_http_post_request(url, data=self.payment_data)
        self.assertEqual(tx.state, 'done')

    def test_paid_payment_creates_token(self):

        self.tx.tokenize = True
        self.tx._apply_updates(self.payment_data)

        self.assertTrue(self.tx.token_id)
        self.assertEqual(self.tx.token_id.provider_ref, 'mdt_test123')


    def test_recurring_payment_uses_stored_mandate_and_customer_id(self):

        self.partner.mollie_customer_id = 'cst_test987'
        token = self.env['payment.token'].create({
        'provider_id': self.provider.id,
        'partner_id': self.partner.id,
        'provider_ref': 'mdt_test987',
        'payment_method_id': self.payment_method.id
        })
        self.tx.token_id = token
        payload = self.tx._mollie_prepare_payment_request_payload()

        self.assertEqual(payload['sequenceType'], 'recurring')
        self.assertEqual(payload['mandateId'], 'mdt_test987')
        self.assertEqual(payload['customerId'], 'cst_test987')
