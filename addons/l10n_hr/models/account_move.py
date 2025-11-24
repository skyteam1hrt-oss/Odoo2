import re

from odoo import api, models, fields


class AccountMove(models.Model):
    _inherit = 'account.move'

    l10n_hr_process_type = fields.Selection(
        [
            ('P1', "P1: Issuing invoices for deliveries of goods and services according to purchase orders, based on contracts"),
            ('P2', "P2: Periodic invoicing for deliveries of goods and services based on contracts"),
            ('P3', "P3: Issuing invoices for delivery according to an independent purchase order"),
            ('P4', "P4: Prepayment (advance payment)"),
            ('P5', "P5: Payment on the spot (Sport payment)"),
            ('P6', "P6: Payment before delivery, based on purchase order"),
            ('P7', "P7: Issuing invoices with references to the delivery note"),
            ('P8', "P8: Issuing invoices with references to the shipping and receipt notes"),
            ('P9', "P9: Credits or invoices with negative amounts, issued for various reasons, including empty returns packaging"),
            ('P10', "P10: Issuing a corrective invoice (reversal/correction of invoice)"),
            ('P11', "P11: Issuing partial and final invoices"),
            ('P12', "P12: Self-issuance of invoice"),
            ('P99', "P99: Customer-defined process"),
        ],
        string="Business process type",
        default='P99',
    )
    l10n_hr_invoice_time = fields.Datetime(string="Time of invoicing", copy=False)
    l10n_hr_fiscal_user_id = fields.Many2one(
        comodel_name="res.partner",
        string="Fiscal User",
        domain=lambda self: self._get_l10n_hr_fiskal_user_id_domain(),
        store=True,
    )
    l10n_hr_operator_name = fields.Char(
        string="Operator Label",
        depends=['l10n_hr_fiscal_user_id'],
    )
    l10n_hr_operator_oib = fields.Char(
        string="Operator OIB",
        depends=['l10n_hr_fiscal_user_id'],
    )
    l10n_hr_fiscalization_number = fields.Char(
        string='Invoice fiscalization number',
        copy=False,
        readonly=True,
        compute='_compute_l10n_hr_fiscalization_number',
    )

    @api.depends('move_type', 'name', 'company_id', 'company_id.country_id')
    def _compute_l10n_hr_fiscalization_number(self):
        """
        Extract the fiscal numbering triple from the document name.
        Only applies for Croatian sales invoices/credit notes. Expected name
        pattern is produced by the overridden `sequence.mixin` logic.
        """
        for move in self:
            move.l10n_hr_fiscalization_number = False
            if (move.move_type in ['out_invoice', 'out_refund']
                and move.name
                and move.company_id.country_id.code == 'HR'):
                parts = move.name.split('-')
                if len(parts) >= 3:
                    move.l10n_hr_fiscalization_number = str(int(parts[2].split('/')[0])) + '/' + '/'.join(parts[2].split('/')[1:])

    def _get_invoice_reference_odoo_invoice(self):
        """
        Override to propose a structured reference for HR domestic flows.
        When the company and partner are both in Croatia and the invoice has a
        computed fiscalization number, return a reference like:
          "HR00 {BrOznRacOznPosPrOznNapUr}"
        where slashes are removed per Croatian banking conventions.
        """
        self.ensure_one()
        # Check if invoice has fiscalization number, company is in Croatia, and partner is in Croatia
        if (self.l10n_hr_fiscalization_number
            and self.company_id.country_id.code == 'HR'
            and self.partner_id.country_id.code == 'HR'):
            fisc_num_hr_format = re.sub(r'\D', '', self.l10n_hr_fiscalization_number)
            return "HR00 " + fisc_num_hr_format
        else:
            return super()._get_invoice_reference_odoo_invoice()

    def _get_l10n_hr_fiskal_user_id_domain(self):
        internal_users = self.env.ref('base.group_user')
        domain = [('user_ids', 'in', internal_users.users.ids)]
        return domain

    @api.onchange('l10n_hr_fiscal_user_id')
    def _onchange_l10n_hr_fiscal_user_id(self):
        for move in self:
            move.l10n_hr_operator_name = move.l10n_hr_fiscal_user_id.name if move.l10n_hr_fiscal_user_id.name else move.l10n_hr_operator_name
            move.l10n_hr_operator_oib = move.l10n_hr_fiscal_user_id.l10n_hr_personal_oib if move.l10n_hr_fiscal_user_id.l10n_hr_personal_oib else move.l10n_hr_operator_oib

    def _post(self, soft=True):
        for move in self:
            if move.company_id.country_id.code == 'HR' and move.move_type in ['out_invoice', 'out_refund']:
                if not move.l10n_hr_fiscal_user_id:
                    move.l10n_hr_fiscal_user_id = move.env.user.partner_id
                if move.l10n_hr_fiscal_user_id.name == 'OdooBot':   # Workaround, the structure isn't really supported but should only affect demo
                    move.l10n_hr_operator_oib = '-----------'
                else:
                    move.l10n_hr_operator_name = move.l10n_hr_fiscal_user_id.name if not move.l10n_hr_operator_name else move.l10n_hr_operator_name
                    move.l10n_hr_operator_oib = move.l10n_hr_fiscal_user_id.l10n_hr_personal_oib if not move.l10n_hr_operator_oib else move.l10n_hr_operator_oib
        return super()._post(soft)
