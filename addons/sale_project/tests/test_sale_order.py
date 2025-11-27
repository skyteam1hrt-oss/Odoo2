from odoo.exceptions import AccessError

from odoo import Command

from odoo.tests import TransactionCase, tagged

@tagged('post_install')
class TestSaleOrderAccess(TransactionCase):

    def setUp(self):

        self.company_1 = self.env['res.company'].create({
            'name': 'Company 1',
            'currency_id': self.env.ref('base.USD').id,
        })
        
        self.company_2 = self.env['res.company'].create({
            'name': 'Company 2',
            'currency_id': self.env.ref('base.EUR').id,
        })
        
        self.user_company_1 = self.env['res.users'].create({
            'name': 'User 1',
            'login': 'user1',
            'password': 'password',
            'company_ids': [(6, 0, [self.company_1.id])],
            'company_id': self.company_1.id,
            'group_ids': [Command.link(self.env.ref('sales_team.group_sale_salesman_all_leads').id)],
        })

        self.admin_user = self.env['res.users'].create({
            'name': 'Admin User',
            'login': 'adminn',
            'password': 'password',
            'company_ids': [(6, 0, [self.company_1.id, self.company_2.id])],
            'company_id': self.company_1.id,
        })

        self.patner = self.env['res.partner'].create({
            'name': 'XYZ',
            'type': 'contact'
        })

        self.project_company_2 = self.env['project.project'].create({
            'name': 'Project Company 2',
            'company_id': self.company_2.id,
        })

        self.sale_order_company_1 = self.env['sale.order'].create({
            'partner_id': self.patner.id,
            'company_id': self.company_1.id,
        })
        self.sale_order_company_1.project_id = self.project_company_2.id

    def test_user_with_company_1_access_can_open_sale_order(self):
        self.env = self.env(user=self.user_company_1)

        sale_order = self.env['sale.order'].browse(self.sale_order_company_1.id)

        self.assertTrue(sale_order.exists())

        try:
            sale_order.read()
        except AccessError:
            self.fail("User should be able to open the sale order, but AccessError was raised.")


        self.assertEqual(
            sale_order.project_id,
            self.project_company_2,
            "Sale Order should remain linked to the project from Company 2."
        )
