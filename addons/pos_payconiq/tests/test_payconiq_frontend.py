from odoo.tests.common import tagged

from odoo.addons.pos_payconiq.tests.payconiq_setup import TestPayconiq


@tagged("post_install", "-at_install")
class TestPayconiqFrontend(TestPayconiq):
    def test_payconiq_display_flow(self):
        self.main_pos_config.with_user(self.pos_user).open_ui()
        self.start_pos_tour("payconiq_display_flow")

    def test_payconiq_sticker_flow(self):
        self.main_pos_config.with_user(self.pos_user).open_ui()
        self.start_pos_tour("payconiq_sticker_flow")
