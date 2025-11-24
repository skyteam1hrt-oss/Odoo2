from odoo import Command
from odoo.addons.account.tests.common import AccountTestInvoicingCommon
from odoo.addons.l10n_hr_edi.tests.test_hr_edi_common import TestL10nHrEdiCommon
from odoo.tests import tagged
from odoo.tools import misc

from lxml import etree


@tagged('post_install_l10n', 'post_install', '-at_install', 'l10n_hr_edi')
class TestL10nHrEdiXml(TestL10nHrEdiCommon, AccountTestInvoicingCommon):

    def test_validate_invoice_from_account_edi_xml_ubl_hr(self):
        """
        Test generated HR UBL basic invoice against XSD validation provided at https://porezna.gov.hr/fiskalizacija/bezgotovinski-racuni/eracun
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
        invoice.l10n_hr_invoice_time = '2017-01-02'
        actual_content, _dummy = self.env['account.edi.xml.ubl_hr'].with_context(lang='en_US')._export_invoice(invoice)
        xsd_schema_file_path = misc.file_path(f'addons/{self.test_module}/tests/xsd/maindoc/UBL-Invoice-2.1.xsd')
        xsd_root = etree.parse(xsd_schema_file_path)
        schema = etree.XMLSchema(xsd_root)
        xml_root = etree.fromstring(actual_content)
        schema.assertValid(xml_root)

    def test_validate_invoice_with_exemption(self):
        """
        Test generated HR UBL invoice with VAT exemption against XSD validation provided at https://porezna.gov.hr/fiskalizacija/bezgotovinski-racuni/eracun
        """
        self.setup_partner_as_hr(self.env.company.partner_id)
        self.setup_partner_as_hr_alt(self.partner_a)
        tax = self.env['account.chart.template'].ref('VAT_S_EU_G')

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
        invoice.l10n_hr_invoice_time = '2017-01-02'
        actual_content, _dummy = self.env['account.edi.xml.ubl_hr'].with_context(lang='en_US')._export_invoice(invoice)
        xsd_schema_file_path = misc.file_path(f'addons/{self.test_module}/tests/xsd/maindoc/UBL-Invoice-2.1.xsd')
        xsd_root = etree.parse(xsd_schema_file_path)
        schema = etree.XMLSchema(xsd_root)
        xml_root = etree.fromstring(actual_content)
        schema.assertValid(xml_root)

    def test_validate_invoice_with_refund(self):
        """
        Test generated HR UBL credit note against XSD validation provided at https://porezna.gov.hr/fiskalizacija/bezgotovinski-racuni/eracun
        """
        self.setup_partner_as_hr(self.env.company.partner_id)
        self.setup_partner_as_hr_alt(self.partner_a)
        tax = self.env['account.chart.template'].ref('VAT_S_IN_ROC_25')

        invoice = self.env['account.move'].create({
            'move_type': 'out_refund',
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
        invoice.l10n_hr_invoice_time = '2017-01-02'
        actual_content, _dummy = self.env['account.edi.xml.ubl_hr'].with_context(lang='en_US')._export_invoice(invoice)
        xsd_schema_file_path = misc.file_path(f'addons/{self.test_module}/tests/xsd/maindoc/UBL-CreditNote-2.1.xsd')
        xsd_root = etree.parse(xsd_schema_file_path)
        schema = etree.XMLSchema(xsd_root)
        xml_root = etree.fromstring(actual_content)
        schema.assertValid(xml_root)
