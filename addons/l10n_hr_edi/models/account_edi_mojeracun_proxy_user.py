"""
MojEracun version of the proxy user model, set up as an AbstractModel as the data is held on res_company.
The integration requires a lot of adjustments to work directly with an extrenal service provier and the original
edi_proxy_user cannot be used as a basis as it is too closely tied to Odoo's own IAP server structure.
"""

import json
import logging
import requests

from odoo import _, models, modules, tools
from odoo.exceptions import UserError

from odoo.addons.account_edi_proxy_client.models.account_edi_proxy_user import AccountEdiProxyError
# from odoo.addons.l10n_dk_nemhandel.tools.demo_utils import handle_demo

_logger = logging.getLogger(__name__)
BATCH_SIZE = 50
TIMEOUT = 30


class AccountEdiProxyClientUser(models.AbstractModel):
    _name = 'account_edi_mojeracun_proxy_client.user'
    _description = 'MojEracun external service proxy user for HR eRacun'

    # -------------------------------------------------------------------------
    # HELPER METHODS
    # -------------------------------------------------------------------------

    def _get_server_url(self, company, edi_mode=None):
        edi_mode = edi_mode or company.l10n_hr_mer_proxy_mode
        urls = {
            'prod': '???',
            'test': 'https://demo.moj-eracun.hr',
            'demo': '???',
        }
        return urls[edi_mode]

    def _make_request(self, company, url, params=False):
        payload = params

        # Last barrier : in case the demo mode is not handled by the caller, we block access.
        if company.l10n_hr_mer_proxy_mode == 'demo':
            raise AccountEdiProxyError("block_demo_mode", "Can't access the proxy in demo mode")

        try:
            response = requests.post(
                url,
                json=payload,
                timeout=TIMEOUT,
                headers={'content-type': 'application/json', 'charset': 'utf-8'}
            )
        except (ValueError, requests.exceptions.ConnectionError, requests.exceptions.MissingSchema, requests.exceptions.Timeout, requests.exceptions.HTTPError):
            raise AccountEdiProxyError('connection_error',
                _('The url that this service requested returned an error. The url it tried to contact was %s', url))

        if 'error' in response:
            message = _('The url that this service requested returned an error. The url it tried to contact was %(url)s. %(error_message)s', url=url, error_message=response['error']['message'])
            if response['error']['code'] == 404:
                message = _('The url that this service tried to contact does not exist. The url was “%s”', url)
            raise AccountEdiProxyError('connection_error', message)

        return response

    def _call_mer_proxy(self, company, endpoint, params=None):
        self.ensure_one()

        params_base = {
            'Username': company.l10n_hr_mer_username,
            'Password': company.l10n_hr_mer_password,
            'CompanyId': company.l10n_hr_mer_company_id,
            'CompanyBu': company.l10n_hr_mer_company_bu,
            'SoftwareId': company.l10n_hr_mer_software_id,
        }
        if params:
            params = params_base | params
        else:
            params = params_base
        params_to_delete = []
        for key, value in params.items():
            if not value:
                params_to_delete.append(key)
        for key in params_to_delete:
            params.pop(key)
        try:
            response = self._make_request(
                company,
                f"{self._get_server_url(company)}{endpoint}",
                params=params,
            )
        except AccountEdiProxyError as e:
            # No need to handle Odoo IAP specific errors
            raise UserError(e.message)

        # Not a good way to handle errors, but the structure is inconsistent
        if response.status_code != 200:
            try:
                error_message = response.json().get('message')
            except requests.exceptions.JSONDecodeError:
                error_message = False
            raise UserError(_("Error handling request: %s", error_message) if error_message else _("HTTP %s: Connection error.", response.status_code))
        return response

    # -------------------------------------------------------------------------
    # CRONS
    # -------------------------------------------------------------------------

    def _cron_mer_get_new_documents(self):
        edi_user_companies = self.env['res.company'].search([('l10n_hr_mer_proxy_state', '=', 'active')])
        for company in edi_user_companies:
            self._mer_get_new_documents(company)

    # Functionally identical to _get_new_documents in intention?
    def _cron_mer_get_document_status_inbox(self):
        edi_user_companies = self.env['res.company'].search([('l10n_hr_mer_proxy_state', '=', 'active')])
        for company in edi_user_companies:
            self._mer_api_query_document_process_status_inbox(company)

    def _cron_mer_update_outbox_document_status(self):
        edi_user_companies = self.env['res.company'].search([('l10n_hr_mer_proxy_state', '=', 'active')])
        for company in edi_user_companies:
            self._mer_update_document_status(company)

    # Check ID API does not work server-side
    def _cron_mer_get_participant_status(self):
        edi_user_companies = self.env['res.company'].search([('l10n_hr_mer_proxy_state', '=', 'active')])
        for company in edi_user_companies:
            self._mer_get_participant_status(company)

    # -------------------------------------------------------------------------
    # MOJERACUN API CALL METHODS
    # -------------------------------------------------------------------------

    def _mer_api_ping(self, company):
        """
        Checks if service is up.
        """
        return requests.get(f'{self._get_server_url(company)}/apis/v2/Ping/')

    def _mer_api_send(self, company, xml_file):
        """
        Send electronic document to a recipient.
        """
        params = {
            'File': xml_file,
        }
        response = self._call_mer_proxy(company, '/apis/v2/send', params=params)
        return response

    def _mer_api_query_inbox(self, company, filter=None, electronic_id=None, status_id=None, date_from=None, date_to=None):
        """
        Status description. Query methods are refered as basic MER document statuses.
        When receiving response from query methods, you will get croatian names of statuses
        (U obradi, Poslan, Preuzet, Povučeno preuzimanje, Neuspjelo).
        """
        params = {
            'Filter': filter,
            'ElectronicId': electronic_id,
            'StatusId': status_id,
            'From': date_from,
            'To': date_to,
        }
        response = self._call_mer_proxy(company, '/apis/v2/queryInbox', params=params)
        return response

    def _mer_api_query_outbox(self, company, filter=None, electronic_id=None, status_id=None, invoice_year=None, invoice_number=None, date_from=None, date_to=None):
        """
        Query outbox is used to check the statuses of your sent documents. For this method, the API returns 10.000 results.
        """
        params = {
            'Filter': filter,
            'ElectronicId': electronic_id,
            'StatusId': status_id,
            'InvoiceYear': invoice_year,
            'InvoiceNumber': invoice_number,
            'From': date_from,
            'To': date_to,
        }
        response = self._call_mer_proxy(company, '/apis/v2/queryOutbox', params=params)
        return response

    def _mer_api_receive_document(self, company, electronic_id):
        """
        Receive method is used for downloading documents. Both sent and incoming, eg. Inbox and Outbox documents.
        """
        # Response object contains only the bytestring XML in _content
        params = {
            'ElectronicId': electronic_id,
        }
        response = self._call_mer_proxy(company, '/apis/v2/receive', params=params)
        return response

    def _mer_api_update_document_process_status(self, company, electronic_id, status_id, rejection_reason=None):
        """
        Document process status codes are used to update status of document after it has been
        downloaded or received in the system of the another information provider / access points.
        They are also referred as business document statuses.
        Statuses 4 and 99 cannot be modified via API.
        """
        params = {
            'ElectronicId': electronic_id,
            'StatusId': status_id,
            'RejectReason': rejection_reason,
        }
        response = self._call_mer_proxy(company, '/apis/v2/UpdateDokumentProcessStatus', params=params)
        return response

    def _mer_api_query_document_process_status_inbox(self, company, electronic_id=None, status_id=None, invoice_year=None, invoice_number=None, date_from=None, date_to=None, by_update_date=None):
        """
        Query inbox is used to discover new documents sent to your company or business unit. For this method, the API returns 20.000 results.
        """
        params = {
            'ElectronicId': electronic_id,
            'StatusId': status_id,
            'InvoiceYear': invoice_year,
            'InvoiceNumber': invoice_number,
            'From': date_from,
            'To': date_to,
            'ByUpdateDate': by_update_date,
        }
        response = self._call_mer_proxy(company, '/apis/v2/queryDocumentProcessStatusInbox', params=params)
        return response

    def _mer_api_query_document_process_status_outbox(self, company, electronic_id=None, status_id=None, invoice_year=None, invoice_number=None, date_from=None, date_to=None, by_update_date=None):
        """
        Query inbox is used to discover new documents sent to your company or business unit. For this method, the API returns 20.000 results.
        """
        params = {
            'ElectronicId': electronic_id,
            'StatusId': status_id,
            'InvoiceYear': invoice_year,
            'InvoiceNumber': invoice_number,
            'From': date_from,
            'To': date_to,
            'ByUpdateDate': by_update_date,
        }
        response = self._call_mer_proxy(company, '/apis/v2/queryDocumentProcessStatusOutbox', params=params)
        return response

    def _mer_api_notify_import(self, company, electronic_id):
        """
        Notify import method is used for sending an information that an invoice is imported into an ERP.
        You can use it to update which document you have successfully imported and to make procedure for
        importing  only documents that you previously did not download and import.
        """
        response = self._call_mer_proxy(company, f'/apis/v2/notifyimport/{electronic_id}', params={})
        return response

    def _mer_api_mark_paid(self, company, electronic_id, payment_date, payment_amount, payment_method):
        """
        Methods for sending payment information for sent documents.
        """
        params = {
            'ElectronicId': electronic_id,
            'PaymentDate': payment_date,
            'PaymentAmoung': payment_amount,
            'PaymentMethod': payment_method,
        }
        response = self._call_mer_proxy(company, '/api/fiscalization/markPaid', params=params)
        return response

    def _mer_api_mark_paid_without_id(self, company, internal_mark, issue_date, sender_id, recipient_id, payment_date, payment_amount, payment_method):
        """
        Methods for sending payment information for sent documents.
        """
        params = {
            'InternalMark': internal_mark,
            'IssueDate': issue_date,
            'SenderIdentifierValue': sender_id,
            'RecipientIdentifierValue': recipient_id,
            'PaymentDate': payment_date,
            'PaymentAmount': payment_amount,
            'PaymentMethod': payment_method,
        }
        response = self._call_mer_proxy(company, '/api/fiscalization/markPaidWithoutElectronicID', params=params)
        return response

    def _mer_api_reject_with_id(self, company, electronic_id, rejection_date, rejection_type, rejection_desc):
        """
        Methods for sending information regarding rejection for received electronic documents.
        """
        params = {
            'ElectronicId': electronic_id,
            'RejectionDate': rejection_date,
            'RejectionReasonType': rejection_type,
            'RejectionReasonDescription': rejection_desc,
        }
        response = self._call_mer_proxy(company, '/api/fiscalization/markPaidWithoutElectronicID', params=params)
        return response

    def _mer_api_reject_without_id(self, company, internal_mark, issue_date, sender_id, recipient_id, rejection_date, rejection_type, rejection_desc):
        """
        Methods for sending information regarding rejection for received electronic documents.
        """
        params = {
            'InternalMark': internal_mark,
            'IssueDate': issue_date,
            'SenderIdentifierValue': sender_id,
            'RecipientIdentifierValue': recipient_id,
            'RejectionDate': rejection_date,
            'RejectionReasonType': rejection_type,
            'RejectionReasonDescription': rejection_desc,
        }
        response = self._call_mer_proxy(company, '/api/fiscalization/markPaidWithoutElectronicID', params=params)
        return response

    def _mer_api_report_operation(self, company, invoice_xml, delivery_date, is_copy, invoice_type):
        """
        Report operation is only used in case of unsuccessful fiscalization using API method SEND.
        When sending document gets rejected from SEND method, you need to create API request for
        sending electronic document to eReporting system of Tax Authority via MER service. After
        you got success response from sending document to this API, you have an option do deliver
        document to the customer in any format and send option (paper, PDF as an attachment to an email)
        """
        params = {
            'xmlInvoice': json.dumps(invoice_xml),
            'DeliveryDate': delivery_date,
            'IsCopy': is_copy,
            'InvoiceType': invoice_type,
        }
        response = self._call_mer_proxy(company, '/api/fiscalization/eReporting', params=params)
        return response

    def _mer_api_check_id(self, company, id_type, id_value):
        """
        This endpoint checks if a given identifier is registered in the AMS system and returns
        its registration status. If the identifier is found, it returns a 200 OK status;
        otherwise, it returns an appropriate error status.
        """
        params = {
            'IdentifierType': id_type,
            'IdentifierValue': id_value,
        }
        response = self._call_mer_proxy(company, '/api/mps/check', params=params)
        return response

    def _mer_api_check_fiscalization_status(self, company, electronic_id, message_type):
        """
        This endpoint retrieves the fiscalization status of a document using its ElectronicId and MessageType.
        """
        params = {
            'ElectronicId': electronic_id,
            'MessageType': message_type,
        }
        response = self._call_mer_proxy(company, '/api/fiscalization/status', params=params)
        return response

    # -------------------------------------------------------------------------
    # BUSINESS ACTIONS
    # -------------------------------------------------------------------------

    # Check identifier functionality doesn't work server-side
    """def _eracun_get_participant_status(self):
        for edi_user in self:
            try:
                proxy_user = edi_user._call_eracun_proxy("/api/eracun/1/participant_status")
            except AccountEdiProxyError as e:
                _logger.error('Error while updating eRacun participant status: %s', e)
                continue
            if proxy_user['eracun_state'] in {'inactive', 'active', 'rejected'}:
                edi_user.company_id.l10n_hr_eracun_proxy_state = proxy_user['eracun_state']"""

    # This should be the thing that is run when the user clicks "Deactivate", if we're giving them the option
    def _mer_deregister_participant(self, company):
        company.ensure_one()
        if company.l10n_hr_mer_proxy_state == 'active':
            # Fetch all documents and message statuses before disabling user so that the invoices are acknowledged
            self._cron_mer_get_new_documents(company)
            self._cron_mer_update_outbox_document_status(company)
            if not tools.config['test_enable'] and not modules.module.current_test:
                self.env.cr.commit()
        company.l10n_hr_mer_proxy_state = 'inactive'

    def _mer_import_invoice(self, company, attachment, electronic_id, mer_document_status, business_document_status):
        """
        Save new documents in an accounting journal, when one is specified on the company.
        :param attachment: the new document
        :param electronic_id: ElectronicId assigned to the document by MER
        :param mer_document_status: basic status of the received document on MER
        :param business_document_status: business status of the document on eRacun
        :return: `True` if the document was saved, `False` if it was not
        """
        company.ensure_one()
        journal = company.l10n_hr_mer_purchase_journal_id
        if not journal:
            return False

        move = self.env['account.move'].create({
            'state': 'draft',
            'journal_id': journal.id,
            'move_type': 'in_invoice',
            'l10n_hr_mer_document_id': electronic_id,
            'l10n_hr_mer_document_status': mer_document_status,
            'l10n_hr_business_document_status': business_document_status,
        })
        if 'is_in_extractable_state' in move._fields:
            move.is_in_extractable_state = False

        move._extend_with_attachments(attachment, new=True)
        move._message_log(
            body=_(
                "eRacun document (ElectroicId: %(electronic_id)s) has been received from MojEracun successfully.",
                electronic_id=electronic_id,
            ),
            attachment_ids=attachment.ids,
        )
        attachment.write({'res_model': 'account.move', 'res_id': move.id})
        return move

    def _mer_get_new_documents(self, companies, undelivered=True, notify=True):
        """
        Import documents from MojEracun. Additional arguments included for testing.
        :param undelivered (bool, optional): Import only undelivered documents. Defaults to True.
        :param notify (bool, optional): Run notify import API after importing. Defaults to True.
        """
        job_count = self._context.get('mer_crons_job_count') or BATCH_SIZE
        need_retrigger = False
        if undelivered:
            params = {
                'Filter': 'Undelivered'
            }
        else:
            params = {}
        imported_documents = {}
        for company in companies:
            try:
                response = self._call_mer_proxy(
                    company,
                    "/apis/v2/queryInbox",
                    params=params,
                )
            except AccountEdiProxyError as e:
                _logger.error(
                    'Error while receiving the document from MojEracun Proxy: %s', e.message,
                )
                continue

            print("--- DEBUG: _mer_get_new_documents() inbox IDs:", [item['ElectronicId'] for item in response.json()], "---")
            documents = [
                {
                    'ElectronicId': document['ElectronicId'],
                    'StatusId': document['StatusId']
                }
                for document in response.json()
            ]
            if not documents:
                continue

            need_retrigger = need_retrigger or len(documents) > job_count
            documents = documents[:job_count]

            proxy_acks = []
            # Retrieve attachments for the document IDs received
            for document in documents:
                document.update({'xml': self._call_mer_proxy(
                    company,
                    "/apis/v2/receive",
                    params={'ElectronicId': document['ElectronicId']},
                )._content})

            print("--- DEBUG: _mer_get_new_documents() received IDs:", [document['ElectronicId'] for document in documents], "---")
            for document in documents:
                electronic_id = document['ElectronicId']
                filename = f'mojeracun_{electronic_id}_attachment'
                attachment = self.env["ir.attachment"].create(
                    {
                        "name": f"{filename}.xml",
                        "raw": document['xml'],
                        "type": "binary",
                        "mimetype": "application/xml",
                    }
                )
                # ElectronicId and StatusID are ints on MER, need to be converted back and forth
                if self._mer_import_invoice(attachment, str(document['ElectronicId']), str(document['StatusId']), '0'):
                    # Only acknowledge when we saved the document somewhere
                    proxy_acks.append(document['ElectronicId'])

            if not tools.config['test_enable']:
                self.env.cr.commit()
            if notify:
                for electronic_id in proxy_acks:
                    self._mer_api_notify_import(company, electronic_id)
            imported_documents.update({company.id: proxy_acks})
        print("--- DEBUG: _mer_get_new_documents() imported documents by user ID:", imported_documents, "---")
        if need_retrigger:
            self.env.ref('l10n_hr_edi.ir_cron_mer_get_new_documents')._trigger()
        # Return which documents were imported, for testing reasons
        return imported_documents

    def _mer_update_document_status(self, company):
        """
        Fetch and update the status of documents currently listed as being processed by MojEracun.
        """
        moves = self.env['account.move'].search([
            ("company_id", "=", company.id),
            ("l10n_hr_mer_document_status", "=", '20'),
            ("l10n_hr_mer_document_id", "!=", False),
        ])
        for move in moves:
            response = self._mer_api_query_document_process_status_inbox(company, electronic_id=move.l10n_hr_mer_document_id)
            move.l10n_hr_mer_document_status = response[0]['StatusId']
