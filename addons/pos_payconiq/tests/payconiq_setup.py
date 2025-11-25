from odoo import Command

from odoo.addons.point_of_sale.tests.test_frontend import TestPointOfSaleHttpCommon


class TestPayconiq(TestPointOfSaleHttpCommon):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        # Currencies and company setup
        cls.eur_currency = cls.env.ref("base.EUR")
        cls.usd_currency = cls.env.ref("base.USD")
        cls.company.currency_id = cls.eur_currency

        # Journals
        cls.payconiq_journal = cls.env["account.journal"].create(
            {
                "name": "Payconiq Journal",
                "code": "PAYCONIQ",
                "type": "bank",
                "company_id": cls.company.id,
                "currency_id": cls.eur_currency.id,
            },
        )

        # Payment Methods
        cls.payment_method_display = cls.env["pos.payment.method"].create(
            {
                "name": "Payconiq - Display",
                "payment_method_type": "external_qr",
                "use_payment_qr": "payconiq",
                "payconiq_usage": "display",
                "company_id": cls.company.id,
                "journal_id": cls.payconiq_journal.id,
                "payconiq_api_key": "display_api_key",
                "payconiq_ppid": "display_profile_id",
            },
        )
        cls.payment_method_sticker_1 = cls.env["pos.payment.method"].create(
            {
                "name": "Payconiq - Sticker 1",
                "payment_method_type": "external_qr",
                "use_payment_qr": "payconiq",
                "payconiq_usage": "sticker",
                "payconiq_sticker_size": "L",
                "company_id": cls.company.id,
                "journal_id": cls.payconiq_journal.id,
                "payconiq_api_key": "sticker_api_key",
                "payconiq_ppid": "sticker_profile_id",
            },
        )
        cls.payment_method_sticker_2 = cls.env["pos.payment.method"].create(
            {
                "name": "Payconiq - Sticker 2",
                "payment_method_type": "external_qr",
                "use_payment_qr": "payconiq",
                "payconiq_usage": "sticker",
                "payconiq_sticker_size": "L",
                "company_id": cls.company.id,
                "journal_id": cls.payconiq_journal.id,
                "payconiq_api_key": "sticker_api_key",
                "payconiq_ppid": "sticker_profile_id",
            },
        )

        # Pos Config
        cls.main_pos_config.auto_validate_terminal_payment = False
        cls.main_pos_config.journal_id.currency_id = cls.eur_currency
        cls.main_pos_config.invoice_journal_id.currency_id = cls.eur_currency
        cls.main_pos_config.use_pricelist = False
        cls.main_pos_config.payment_method_ids = [
            Command.clear(),
            Command.link(cls.payment_method_display.id),
            Command.link(cls.payment_method_sticker_1.id),
            Command.link(cls.payment_method_sticker_2.id),
        ]
