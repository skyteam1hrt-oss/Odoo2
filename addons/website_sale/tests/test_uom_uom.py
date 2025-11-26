from odoo.tests import tagged

from odoo.addons.website_sale.tests.common import WebsiteSaleCommon


@tagged('post_install', '-at_install')
class TestUomUom(WebsiteSaleCommon):

    def test_is_available_empty_website_ids(self):
        uom = self.env['uom.uom'].create({
            'name': 'Test UoM'
        })

        self.assertTrue(uom.is_available())

    def test_is_available_current_website(self):
        uom = self.env['uom.uom'].create({
            'name': 'Test UoM',
            'website_ids': [self.website.id]
        })

        self.assertTrue(uom.is_available())

    def test_is_available_other_website(self):
        website = self.env['website'].create({
            'name': 'Other website'
        })

        uom = self.env['uom.uom'].create({
            'name': 'Test UoM',
            'website_ids': [website.id]
        })

        self.assertFalse(uom.is_available())
