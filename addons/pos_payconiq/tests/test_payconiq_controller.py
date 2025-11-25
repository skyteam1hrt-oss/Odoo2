import datetime
import json

from odoo.tests.common import HttpCase, tagged


@tagged("post_install", "-at_install")
class TestPayconiqController(HttpCase):
    def test_payconiq_webhook_success(self):
        # Create payconiq payment
        payconiq_payment = self.env["pos.payment.payconiq"].create(
            {
                "payconiq_id": "abcdefghijqklmnopqrstuvw",
                "qr_code": "https://test.qr.code",
                "uuid": "uuid-test",
                "user_id": self.env.user.id,
            },
        )

        # Simulate webhook notification
        headers = {"content-type": "application/json"}
        now = datetime.datetime.now(datetime.timezone.utc)
        payload = {
            "paymentId": payconiq_payment.payconiq_id,
            "transferAmount": 100,
            "tippingAmount": 0,
            "amount": 100,
            "totalAmount": 100,
            "description": "Sample description",
            "createdAt": now.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
            "expireAt": (now + datetime.timedelta(minutes=3)).strftime(
                "%Y-%m-%dT%H:%M:%S.%f",
            )[:-3]
            + "Z",
            "succeededAt": (now + datetime.timedelta(minutes=1)).strftime(
                "%Y-%m-%dT%H:%M:%S.%f",
            )[:-3]
            + "Z",
            "status": "SUCCEEDED",
            "debtor": {"name": "John", "iban": "*************12636"},
            "currency": "EUR",
        }

        response = self.url_open(
            "/webhook/payconiq",
            data=json.dumps(payload),
            headers=headers,
            method="POST",
        )
        self.assertEqual(200, response.status_code, "Webhook not OK")

    def test_payconiq_webhook_payment_not_found(self):
        # Simulate webhook notification
        headers = {"content-type": "application/json"}
        now = datetime.datetime.now(datetime.timezone.utc)
        payload = {
            "paymentId": False,
            "transferAmount": 100,
            "tippingAmount": 0,
            "amount": 100,
            "totalAmount": 100,
            "description": "Sample description",
            "createdAt": now.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
            "expireAt": (now + datetime.timedelta(minutes=3)).strftime(
                "%Y-%m-%dT%H:%M:%S.%f",
            )[:-3]
            + "Z",
            "succeededAt": (now + datetime.timedelta(minutes=1)).strftime(
                "%Y-%m-%dT%H:%M:%S.%f",
            )[:-3]
            + "Z",
            "status": "SUCCEEDED",
            "debtor": {"name": "John", "iban": "*************12636"},
            "currency": "EUR",
        }

        response = self.url_open(
            "/webhook/payconiq",
            data=json.dumps(payload),
            headers=headers,
            method="POST",
        )
        self.assertEqual(404, response.status_code, "Webhook not NOT_FOUND")
