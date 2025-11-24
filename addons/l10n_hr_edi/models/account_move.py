from odoo import _, api, models, fields


class AccountMove(models.Model):
    _inherit = 'account.move'

    l10n_hr_mer_document_id = fields.Char(string='MojEracun document ElectronicId', copy=False)
    l10n_hr_mer_document_status = fields.Selection(
        selection=[
            ('20', 'In validation'),
            ('30', 'Sent'),
            ('40', 'Delivered'),
            ('45', 'Canceled'),
            ('50', 'Unsuccessful'),
        ],
        string='MojEracun basic document status',
        help="MojEracun internal document status - to be validated and received by the customer.",
        copy=False,
    )
    # This seems to somewhat correspond to Odoo account_move state,
    # but also contains eRacun related load and overlaps with the other MER status
    l10n_hr_business_document_status = fields.Selection(
        selection=[
            ('0', 'APPROVED'),
            ('1', 'REJECTED'),
            ('2', 'PAYMENT_FULFILLED'),
            ('3', 'PAYMENT_PARTIALLY_FULLFILLED'),
            ('4', 'RECEIVING_CONFIRMED'),
            ('99', 'RECEIVED'),
        ],
        string='MojEracun business document status',
        copy=False,
    )

    @api.model
    def _get_ubl_cii_builder_from_xml_tree(self, tree):
        customization_id = tree.find('{*}CustomizationID')
        if tree.find('{*}UBLVersionID') is not None and customization_id is not None:
            if customization_id.text == 'urn:cen.eu:en16931:2017#compliant#urn:mfin.gov.hr:cius-2025:1.0#conformant#urn:mfin.gov.hr:ext-2025:1.0':
                return self.env['account.edi.xml.ubl_hr']
        return super()._get_ubl_cii_builder_from_xml_tree(tree)

    def _invoice_paid_hook(self):
        for move in self:
            if move.l10n_hr_mer_document_id:
                print("--- DEBUG: am - marking MER move status as paid")
                move.l10n_hr_business_document_status = '3'
                self.env['account_edi_mojeracun_proxy_client.user']._mer_api_update_document_process_status(
                    move.company_id,
                    move.l10n_hr_mer_document_id,
                    3,
                )
        super()._invoice_paid_hook()

    def l10n_hr_edi_mer_action_reject(self):
        self.ensure_one
        return {
            'name': _("Reject MojEracun invoice"),
            'type': 'ir.actions.act_window',
            'view_mode': 'form',
            'res_model': 'mojeracun.reject.wizard',
            'target': 'new',
            'context': {
                'active_model': 'account.move',
                'active_ids': self.ids,
            },
        }
