# Part of Odoo. See LICENSE file for full copyright and licensing details.
import datetime
from odoo.tests import tagged
from odoo.addons.point_of_sale.tests.test_frontend import TestPointOfSaleHttpCommon


@tagged('post_install', '-at_install')
class TestUi(TestPointOfSaleHttpCommon):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()

        cls.event_category = cls.env['pos.category'].create({
            'name': 'Events',
        })

        cls.product_event = cls.env['product.product'].create({
            'name': 'Event Ticket',
            'type': 'service',
            'list_price': 100,
            'taxes_id': False,
            'available_in_pos': True,
            'service_tracking': 'event',
            'pos_categ_ids': [(4, cls.event_category.id)],
        })

        cls.test_event = cls.env['event.event'].create({
            'name': 'My Awesome Event',
            'user_id': cls.pos_admin.id,
            'date_begin': datetime.datetime.now() + datetime.timedelta(days=1),
            'date_end': datetime.datetime.now() + datetime.timedelta(days=2),
            'seats_limited': True,
            'seats_max': 2,
            'event_ticket_ids': [(0, 0, {
                'name': 'Ticket Basic',
                'product_id': cls.product_event.id,
                'seats_max': 1,
                'price': 100,
            }), (0, 0, {
                'name': 'Ticket VIP',
                'seats_max': 1,
                'product_id': cls.product_event.id,
                'price': 200,
            })],
            'question_ids': [
                (0, 0, {
                    'title': 'Question1',
                    'question_type': 'simple_choice',
                    'once_per_order': False,
                    'answer_ids': [
                        (0, 0, {'name': 'Q1-Answer1'}),
                        (0, 0, {'name': 'Q1-Answer2'})
                    ],
                }),
                (0, 0, {
                    'title': 'Question2',
                    'question_type': 'simple_choice',
                    'once_per_order': True,
                    'answer_ids': [
                        (0, 0, {'name': 'Q2-Answer1'}),
                        (0, 0, {'name': 'Q2-Answer2'})
                    ],
                }),
                (0, 0, {
                    'title': 'Question3',
                    'question_type': 'simple_choice',
                    'once_per_order': True,
                    'is_mandatory_answer': True,
                    'answer_ids': [
                        (0, 0, {'name': 'Q3-Answer1'}),
                        (0, 0, {'name': 'Q3-Answer2'})
                    ],
                })
            ]
        })

    def test_selling_event_in_pos(self):
        self.pos_user.write({
            'groups_id': [
                (4, self.env.ref('event.group_event_user').id),
            ]
        })
        self.main_pos_config.with_user(self.pos_user).open_ui()
        self.start_tour("/pos/ui?config_id=%d" % self.main_pos_config.id, 'SellingEventInPos', login="pos_user")

        order = self.env['pos.order'].search([], order='id desc', limit=1)
        event_registration = order.lines[0].event_registration_ids
        event_answer_name = event_registration.registration_answer_ids.value_answer_id.mapped('name')
        self.assertEqual(len(event_registration.registration_answer_ids), 3)
        self.assertEqual(event_answer_name, ['Q1-Answer1', 'Q2-Answer1', 'Q3-Answer1'])

    def test_event_registration_answer_propagation_in_pos(self):
        self.pos_user.write({
            "groups_id": [
                (4, self.env.ref("event.group_event_user").id),
            ]
        })

        self.test_event.seats_max = 3
        self.test_event.event_ticket_ids.seats_max = 3
        self.test_event.question_ids = [
            (5, 0, 0),
            (0, 0, {
                "title": "qName_OPO",
                "question_type": "name",
                "once_per_order": True,
            }),
            (0, 0, {
                "title": "qSimpleChoice_OPO",
                "question_type": "simple_choice",
                "once_per_order": True,
                "answer_ids": [
                    (0, 0, {"name": "A"}),
                    (0, 0, {"name": "B"})
                ],
            }),
            (0, 0, {
                "title": "qName",
                "question_type": "name",
                "once_per_order": False,
            }),
            (0, 0, {
                "title": "qCompanyName1",
                "question_type": "company_name",
                "once_per_order": False,
            }),
            (0, 0, {
                "title": "qCompanyName2",
                "question_type": "company_name",
                "once_per_order": False,
            }),
        ]

        """
        There are 3 registrations in the tour:
        OPO answers: qName_OPO:"name-group", qSimpleChoice_OPO:"A"
        Individual answers:
            r_1: qName:"name-r1", qCompanyName1:"company-r1-1", qCompanyName2:"company-r1-2"
            r_2: qCompanyName2:"company-r2"
            r_3: /
        """
        self.main_pos_config.with_user(self.pos_user).open_ui()
        self.start_tour(
            "/pos/ui?config_id=%d" % self.main_pos_config.id,
            "test_event_registration_answer_propagation_in_pos",
            login="pos_user"
        )

        order = self.env["pos.order"].search([], order="id desc", limit=1)
        event_registrations = order.lines[0].event_registration_ids
        # First answer to a company_name question should have precedence
        event_registration_1 = event_registrations.filtered(lambda r: r.company_name == "company-r1-1")
        event_registration_2 = event_registrations.filtered(lambda r: r.company_name == "company-r2")
        event_registration_3 = event_registrations.filtered(lambda r: not r.company_name)
        self.assertTrue(event_registration_1)
        self.assertTrue(event_registration_2)
        self.assertTrue(event_registration_3)

        # OPO name should be propagated with precedence over individual answers on registration records
        self.assertEqual(event_registrations.mapped("name"), ["name-group", "name-group", "name-group"])

        # All records should have the OPO answers propagated in their registration_answer_ids
        self.assertEqual(len(event_registration_1.registration_answer_ids), 5)
        self.assertEqual(len(event_registration_1.registration_answer_choice_ids), 1)
        self.assertEqual(len(event_registration_2.registration_answer_ids), 3)
        self.assertEqual(len(event_registration_2.registration_answer_choice_ids), 1)
        self.assertEqual(len(event_registration_3.registration_answer_ids), 2)
        self.assertEqual(len(event_registration_3.registration_answer_choice_ids), 1)
