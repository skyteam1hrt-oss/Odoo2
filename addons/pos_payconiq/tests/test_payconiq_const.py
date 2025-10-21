from odoo.tests.common import tagged

from odoo.addons.base.tests.common import BaseCommon
from odoo.addons.pos_payconiq import const


@tagged("post_install", "-at_install")
class TestPayconiqConst(BaseCommon):
    def test_payconiq_constants(self):
        self.assertEqual(
            const.API_URL,
            "https://merchant.api.bancontact.net",
            "API_URL should match the constant in const.py",
        )

        self.assertEqual(
            const.SUPPORTED_CURRENCIES,
            ("EUR",),
            "SUPPORTED_CURRENCIES should match the constant in const.py",
        )

        self.assertEqual(
            const.SUPPORTED_COUNTRIES,
            (
                "BE",
                "AT",
                "BG",
                "HR",
                "CY",
                "CZ",
                "DK",
                "EE",
                "FI",
                "FR",
                "GR",
                "HU",
                "IE",
                "IT",
                "LV",
                "LT",
                "LU",
                "MT",
                "NL",
                "PL",
                "PT",
                "RO",
                "SK",
                "SI",
                "ES",
                "SE",
            ),
            "SUPPORTED_COUNTRIES should match the constant in const.py",
        )

        self.assertEqual(const.ISS_KEY, "https://payconiq.com/iss")
        self.assertEqual(const.ISS_VALUE, "Payconiq")
        self.assertEqual(const.IAT_KEY, "https://payconiq.com/iat")
        self.assertEqual(const.JTI_KEY, "https://payconiq.com/jti")
        self.assertEqual(const.PATH_KEY, "https://payconiq.com/path")
        self.assertEqual(const.SUB_KEY, "https://payconiq.com/sub")

        self.assertEqual(
            const.JWKS_URL,
            "https://jwks.bancontact.net",
            "JWKS_URL should match the constant in const.py",
        )
        self.assertEqual(
            const.JWKS_TTL,
            12,
            "JWKS_TTL should match the constant in const.py",
        )

        self.assertEqual(
            const.QR_GENERATOR_URL,
            "https://qrcodegenerator.api.bancontact.net/qrcode?f=PNG&s=%s&c=https://payconiq.com/l/1/%s/pm%s",
            "QR_GENERATOR_URL should match the constant in const.py",
        )

        self.assertEqual(
            const.BASE_CALLBACK_URL,
            "",
            "BASE_CALLBACK_URL should match the constant in const.py",
        )
