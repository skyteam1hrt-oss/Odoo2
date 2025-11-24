from datetime import timedelta

from odoo import _, fields, models
from odoo.addons.account_edi_proxy_client.models.account_edi_proxy_user import AccountEdiProxyError


class AccountMoveSend(models.AbstractModel):
    _inherit = 'account.move.send'

    # -------------------------------------------------------------------------
    # SENDING METHODS
    # -------------------------------------------------------------------------

    def _get_default_invoice_edi_format(self, move, **kwargs) -> str:
        # EXTENDS 'account'
        if 'mojeracun' in kwargs.get('sending_methods', []):
            return 'ubl_hr'
        return super()._get_default_invoice_edi_format(move, **kwargs)

    def _is_applicable_to_company(self, method, company):
        # EXTENDS 'account'
        if method == 'mojeracun':
            return company.l10n_hr_mer_proxy_state != 'rejected' and company.country_id.code == 'HR'
        return super()._is_applicable_to_company(method, company)

    def _is_applicable_to_move(self, method, move, **move_data):
        # EXTENDS 'account'
        if method == 'mojeracun':
            partner = move.partner_id.commercial_partner_id.with_company(move.company_id)
            invoice_edi_format = move_data.get('invoice_edi_format') or 'ubl_hr'
            return all([
                self._is_applicable_to_company(method, move.company_id),
                partner.invoice_edi_format == 'ubl_hr',
                partner.invoice_sending_method == 'mojeracun',
                move.company_id.l10n_hr_mer_proxy_state != 'rejected',
                move._need_ubl_cii_xml(invoice_edi_format)
                or move.ubl_cii_xml_id and move.l10n_hr_mer_document_status not in {'20', '30', '40'},
            ])
        return super()._is_applicable_to_move(method, move, **move_data)

    def _hook_if_errors(self, moves_data, allow_raising=True):
        # EXTENDS 'account'
        moves_failed_file_generation = self.env['account.move']
        for move, move_data in moves_data.items():
            if 'mojeracun' in move_data['sending_methods'] and move_data.get('blocking_error'):
                moves_failed_file_generation |= move
        moves_failed_file_generation.l10n_hr_mer_document_status = '45'
        return super()._hook_if_errors(moves_data, allow_raising=allow_raising)

    def _call_web_service_after_invoice_pdf_render(self, invoices_data):
        print("--- DEBUG: O:ams - _call_web_service() ---")
        # EXTENDS 'account'
        super()._call_web_service_after_invoice_pdf_render(invoices_data)

        for invoice, invoice_data in invoices_data.items():
            print(" -> loop:", invoice, end=' ')
            # Looks like MojEracun determines the receiver endpoint entirely from the XML
            # (as there are no other parameters for the send API), so no need to check for partner endpoint
            # The error retured is in Croatian, but a HR user is supposed to be able to read it
            if 'mojeracun' not in invoice_data['sending_methods']:
                print("- not in sending methods!")
                continue

            if not self._is_applicable_to_move('mojeracun', invoice, **invoice_data):
                print("- not appliccable!")
                continue

            if invoice_data.get('ubl_cii_xml_attachment_values'):
                print("-> getting raw from invoice_data:", end=' ')
                xml_file = invoice_data['ubl_cii_xml_attachment_values']['raw']
            # Check appliccable states!
            elif invoice.ubl_cii_xml_id and invoice.l10n_hr_mer_document_status not in {'20', '30', '40'}:
                print("-> getting raw from invoice:", end=' ')
                xml_file = invoice.ubl_cii_xml_id.raw
            else:
                print("-> error getting xml!")
                invoice.l10n_hr_mer_document_status = '50'
                builder = invoice.partner_id.commercial_partner_id._get_edi_builder(invoice_data['invoice_edi_format'])
                invoice_data['error'] = _(
                    "Errors occurred while creating the EDI document (format: %s):",
                    builder._description,
                )
                continue
            print(xml_file[:100])

            try:
                response = self.env['account_edi_mojeracun_proxy_client.user']._mer_api_send(invoice.company_id, xml_file.decode())
            except AccountEdiProxyError as e:
                print("-> AccountEdiProxyError")
                invoice.l10n_hr_mer_document_status = '50'
                invoice_data['error'] = e.message
            else:
                print("-> response:", response)
                if response.status_code != 200:
                    invoice.l10n_hr_mer_document_status = '50'
                    invoice_data['error'] = f"HTTP error: status code {response.status_code}"
                else:
                    if not isinstance(response.json(), list) and response.json().get('File'):   # This appears to be the "error" format
                        print("-> error sending:", response.json().get('File'))
                        invoice.l10n_hr_mer_document_status = '50'
                        invoice_data['error'] = response.json().get('File')['Messages']
                    else:
                        print("-> response:", response.json())
                        invoice.l10n_hr_mer_document_id = response.json()['ElectronicId']
                        invoice.l10n_hr_mer_document_status = '20'
                        log_message = _('The document has been sent to MojEracun service provider for processing')
                        invoice._message_log(body=log_message)
                        self.env.ref('l10n_hr_edi.ir_cron_mer_update_outbox_document_status')._trigger(at=fields.Datetime.now() + timedelta(minutes=5))

            if self._can_commit():
                self._cr.commit()
