# These are LIVE tests of the MojEracun API (demo server).
# Current inbox documents: 3084664, 3084663, 3084656, 3083666, 3082259
# First two have broken taxes, last two have a proper HR tax
# All five have scuffed company setup

from odoo import Command
from odoo.addons.account.tests.test_account_move_send import TestAccountMoveSendCommon
from odoo.addons.l10n_hr_edi.tests.test_hr_edi_common import TestL10nHrEdiCommon
from odoo.tests import tagged


@tagged('external', 'external_l10n', 'post_install', '-post_install_l10n', '-at_install', '-standard', 'l10n_hr_edi_live')
class TestL10nHrEdiMerApi(TestL10nHrEdiCommon, TestAccountMoveSendCommon):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()

        cls.env.company.write({
            'l10n_hr_mer_proxy_mode': 'test',
            'l10n_hr_mer_username': '12513',
            'l10n_hr_mer_password': 'AeXLoJf9Ld',
            'l10n_hr_mer_company_id': 'BE0477472701',
            'l10n_hr_mer_company_bu': None,
            'l10n_hr_mer_software_id': 'Test-002',
        })
        cls.env.company._l10n_hr_activate_mojeracun()

    def test_mer_api_ping(self):
        """
        Test MER server responding correctly to the basic ping API.
        """
        response = self.env['account_edi_mojeracun_proxy_client.user']._mer_api_ping(self.env.company)
        self.assertEqual(response.status_code, 200)

    # Works up to status update
    def _test_mer_api_send(self):
        """
        Test sending generated invoice through MER, bypassing most of the `account.move.send` flow.
        WARNING: permanently changes the state of the demo server!
        """
        self.setup_partner_as_hr(self.env.company.partner_id)
        self.setup_partner_as_be(self.partner_a)
        tax = self.env['account.chart.template'].ref('VAT_S_IN_ROC_25')

        invoice = self.env['account.move'].create({
            'move_type': 'out_invoice',
            'partner_id': self.partner_a.id,
            'invoice_date': '2017-01-01',
            'invoice_line_ids': [
                Command.create({
                    'product_id': self.product_a.id,
                    'price_unit': 100.0,
                    'tax_ids': [Command.set(tax.ids)],
                }),
            ],
        })
        invoice.action_post()

        moves_data = {move.sudo(): {**self.env['account.move.send']._get_default_sending_settings(move)} for move in [invoice]}
        self.env['account.move.send']._generate_invoice_documents(moves_data, allow_fallback_pdf=False)

        print("--- DEBUG: test_mer_api_send(): invoice eID:", invoice.l10n_hr_mer_document_id, "status:", invoice.l10n_hr_mer_document_status, "---")
        self.assertRecordValues(invoice, [{
            'l10n_hr_mer_document_status': '20',
        }])
        self.assertNotEqual(invoice.l10n_hr_mer_document_id, False)

    # Works up to status update
    def _test_mer_flow_send(self):
        """
        Test sending generated invoice through MER using the normal `account.move.send` flow.
        WARNING: permanently changes the state of the demo server!
        """
        self.setup_partner_as_hr(self.env.company.partner_id)
        self.setup_partner_as_be(self.partner_a)
        tax = self.env['account.chart.template'].ref('VAT_S_IN_ROC_25')

        invoice = self.env['account.move'].create({
            'move_type': 'out_invoice',
            'partner_id': self.partner_a.id,
            'invoice_date': '2017-01-01',
            'invoice_line_ids': [
                Command.create({
                    'product_id': self.product_a.id,
                    'price_unit': 100.0,
                    'tax_ids': [Command.set(tax.ids)],
                }),
            ],
        })
        invoice.action_post()

        send_and_print = self.create_send_and_print(invoice)
        send_and_print._generate_and_send_invoices(invoice)

        print("--- DEBUG: test_mer_api_send_alt(): invoice eID:", invoice.l10n_hr_mer_document_id, "status:", invoice.l10n_hr_mer_document_status, "---")
        self.assertRecordValues(invoice, [{
            'l10n_hr_mer_document_status': '20',
        }])
        self.assertNotEqual(invoice.l10n_hr_mer_document_id, False)

    def test_mer_api_query_inbox(self):
        """
        Test querying MER inbox for documents present, without a filter.
        Response depends on the documents sent to the server up to this point,
        so the only thing that can be really evaluated is not getting an error.
        """
        response = self.env['account_edi_mojeracun_proxy_client.user']._mer_api_query_inbox(
            self.env.company,
            filter=None,
            electronic_id=None,
            status_id=None,
            date_from=None,
            date_to=None
        )
        self.assertEqual(response.status_code, 200)
        print("--- DEBUG: inbox API document IDs:", [item['ElectronicId'] for item in response.json()], "---")
        self.assertEqual(response._content[:2] + response._content[-2:], b'[{}]')

    def test_mer_api_query_outbox(self):
        """
        Test querying MER outbox for documents present, without a filter.
        Response depends on the documents sent to the server up to this point,
        so the only thing that can be really evaluated is not getting an error.
        """
        response = self.env['account_edi_mojeracun_proxy_client.user'].proxy_user._mer_api_query_outbox(
            filter=None,
            electronic_id=None,
            status_id=None,
            invoice_year=None,
            invoice_number=None,
            date_from=None,
            date_to=None
        )
        self.assertEqual(response.status_code, 200)
        print("--- DEBUG: outbox API document IDs:", [item['ElectronicId'] for item in response.json()], "---")
        self.assertEqual(response._content[:2] + response._content[-2:], b'[{}]')

    # Currently doesn't work, only getting 500 as response
    def _test_mer_api_check_identifier(self):
        """
        Test checking a partner (own) endpoint being present in the MojEracun system.
        """
        response = self.env['account_edi_mojeracun_proxy_client.user'].proxy_user._mer_api_check_id(
            self.env.company,
            id_type='1',
            id_value=self.env.company.l10n_hr_mer_company_id
        )
        print("--- DEBUG: check ID API:", response, "---")
        self.assertEqual(response.status_code, 200)

    def test_mer_api_receive(self):
        """
        Test recieving a document with known MER ElectronicId from the MER system and importing it.
        Invoices sent to the demo server are returned as vendor bills.
        """
        mer_document_id = '3084664'
        response = self.env['account_edi_mojeracun_proxy_client.user']._mer_api_receive_document(
            self.env.company,
            electronic_id=mer_document_id
        )
        print("--- DEBUG: receive API:", response._content[:100], "---")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response._content[:100], b'<?xml version="1.0" encoding="Utf-8" standalone="no"?><Invoice xmlns="urn:oasis:names:specification:')
        attachment = self.env["ir.attachment"].create({
                "name": f'mojeracun_{mer_document_id}_attachment.xml',
                "raw": response._content,
                "type": "binary",
                "mimetype": "application/xml",
            })
        move = self.env['account_edi_mojeracun_proxy_client.user']._mer_import_invoice(
            self.env.company,
            attachment,
            mer_document_id,
            '40',
            '0'
        )
        print("--- DEBUG: receive API: partners:", move.partner_id.name, move.partner_id.vat, "/", self.partner_a.name, self.partner_a.vat, "---")
        self.assertEqual(
            [
                move.invoice_date.strftime("%Y-%m-%d"),
                move.partner_id.name,
                move.amount_total,
                move.invoice_line_ids.product_id,
                move.line_ids[0].tax_ids,
            ],
            [
                '2017-01-01',
                self.company_data['company'].name,
                125.0,
                self.product_a,
                self.env['account.chart.template'].ref('VAT_P_IN_ROC_25'),  # The tax is flipped to purchase
            ]
        )

    def test_mer_flow_get_new_documents(self):
        """
        Test the flow of getting new documents from the MER server.
        For testing purposes, this is set up to fetch all the documents present rather than only
        the 'new' ones, allowing the test to be rerun successfully with no server changes,
        and to not notify MER of successful document import.
        As specific documents received depend on the state of the server, we can only check that
        something was imported successfully.
        """
        imported_documents = self.env['account_edi_mojeracun_proxy_client.user']._mer_get_new_documents(
            self.env.company,
            undelivered=False,
            notify=False
        )[self.proxy_user.id]

        # Additional debug readouts
        """registered_documents = []
        for i in range(len(imported_documents)):
            move = self.env['account.move'].search([('l10n_hr_mer_document_id', '=', str(imported_documents[i]))])
            registered_documents.append({'MER id': str(imported_documents[i]), 'move': move})
            print("--- DEBUG: ~get new documents API: move readout: ---",
                  "\n> move.id", move.id,
                  "\n> move.l10n_hr_mer_document_id", move.l10n_hr_mer_document_id,
                  "\n> move.amount_total", move.amount_total,
                  "\n> move.invoice_date:", move.invoice_date,
                  "\n> move.invoice_line_ids:", move.invoice_line_ids)
            for line in move.invoice_line_ids:
                print("-> line.product_id:", line.product_id,
                      "\n-> line.price_unit:", line.price_unit,
                      "\n-> line.tax_ids:", line.tax_ids)
        print("--- DEBUG: get 'new' documents FLOW:", registered_documents, "---")"""

        moves = self.env['account.move'].search([('l10n_hr_mer_document_id', '!=', False)])
        for move in moves[-5:]:  # Testing import behavior for the first few moves in the system as they remain consistent
            self.assertNotEqual(move.invoice_date, False)
            self.assertNotEqual(move.partner_id, False)
            self.assertNotEqual(move.amount_total, 0.0)
            self.assertNotEqual(move.invoice_line_ids.product_id, False)
            self.assertNotEqual(move.line_ids, False)

    # Currently is not supported by the test server
    # The scheme of sending API requests works, but the test is proving to be a pain to set up correctly for partial payments
    def _test_mer_flow_report_payment(self):
        """
        Test reporting a payment for a document within the MER system.
        First create a partial payment for the document, then add the remaining payment.
        WARNING: permanently changes the state of the demo server!
        """
        mer_document_id = '3084663'
        response = self.env['account_edi_mojeracun_proxy_client.user']._mer_api_receive_document(
            self.env.company,
            electronic_id=mer_document_id
        )
        attachment = self.env["ir.attachment"].create({
                "name": f'mojeracun_{mer_document_id}_attachment.xml',
                "raw": response._content,
                "type": "binary",
                "mimetype": "application/xml",
            })
        move = self.env['account_edi_mojeracun_proxy_client.user']._mer_import_invoice(
            self.env.company,
            attachment,
            mer_document_id,
            '40',
            '0'
        )
        move.action_post()

        # Only checking full payment at the moment
        payment_1 = self.env['account.payment.register'].with_context(active_ids=move.ids, active_model='account.move').create({
            'amount': 125.0,
            'payment_date': '2017-01-02',
        })._create_payments()
        st_line_1 = self.env['account.bank.statement.line'].create({
            'amount': 125.0,
            'date': '2017-01-02',
            'payment_ref': 'turlututu',
        })
        self.env.cr.execute("UPDATE account_bank_statement_line SET create_date = %s WHERE id=%s", (st_line_1.date, st_line_1.id))
        wizard = self.env['bank.rec.widget'].with_context(default_st_line_id=st_line_1.id).new({})
        wizard._action_add_new_amls(move.line_ids[2], allow_partial=True)
        wizard._action_validate()
        # stuff hopefully happens
        print("--- DEBUG: mark paid API first payment: move stuff:", move.l10n_hr_mer_document_id, move.move_type, move.payment_state,
              move.amount_total, move.amount_residual, move.matched_payment_ids, "---")
        response = self.proxy_user._mer_api_query_document_process_status_inbox(electronic_id=mer_document_id)
        print("--- DEBUG: mark paid API first payment: query:", response.json(), "---")
        # Current DocumentProcessStatusId is '4' because of the whole return-to-inbox thing,
        # so this won't work anyway without server-side changes
        #self.assertEqual(response.json()[0]['DocumentProcessStatusId'], 2)
