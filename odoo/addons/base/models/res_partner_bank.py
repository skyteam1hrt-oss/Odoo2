import re

from odoo import api, fields, models
from odoo.exceptions import ValidationError


def sanitize_account_number(acc_number):
    if acc_number:
        return re.sub(r'\W+', '', acc_number).upper()
    return False


class ResPartnerBank(models.Model):
    _name = 'res.partner.bank'
    _rec_name = 'acc_number'
    _description = 'Bank Account'
    _order = 'sequence, id'

    @api.model
    def get_supported_account_types(self):
        return self._get_supported_account_types()

    @api.model
    def _get_supported_account_types(self):
        return [('bank', self.env._('Normal'))]

    active = fields.Boolean(default=True)
    acc_type = fields.Selection(selection=lambda x: x.env['res.partner.bank'].get_supported_account_types(), compute='_compute_acc_type', string='Type', help='Bank account type: Normal or IBAN. Inferred from the bank account number.')
    acc_number_label = fields.Selection(selection=[
        ('all', "Account Number"),
        ('au', "PayID"),
        ('mx', "CLABE"),
    ], required=True, compute='_compute_labels', precompute=True, store=True, readonly=False)
    acc_number = fields.Char('Account Number', required=True, search='_search_acc_number')
    sanitized_acc_number = fields.Char(compute='_compute_sanitized_acc_number', string='Sanitized Account Number', readonly=True, store=True)
    acc_holder_name = fields.Char(string='Holder Name', help="Account holder name, in case it is different than the name of the Account Holder", compute='_compute_account_holder_name', readonly=False, store=True)
    partner_id = fields.Many2one('res.partner', "Partner", ondelete='cascade', index=True, domain=['|', ('is_company', '=', True), ('parent_id', '=', False)], required=True)
    allow_out_payment = fields.Boolean('Send Money', help='This account can be used for outgoing payments', default=False, copy=False, readonly=False)

    # bank fields
    bank_name = fields.Char()
    bank_street = fields.Char()
    bank_street2 = fields.Char()
    bank_zip = fields.Char()
    bank_city = fields.Char()
    bank_state_id = fields.Many2one('res.country.state', 'Fed. State', domain="[('country_id', '=?', bank_country_id)]")
    bank_country_id = fields.Many2one('res.country', compute='_compute_bank_country_id', store=True, readonly=False)
    country_code = fields.Char(related='bank_country_id.code')
    bank_email = fields.Char()
    bank_phone = fields.Char()
    bank_bic = fields.Char(string="SWIFT", index=True)
    clearing_number_label = fields.Selection(selection=[
        ('all', "Clearing Number"),
        ('au', "BSB"),
        ('ca', "Routing Number (EFT)"),
        ('cl', "SBIF Code"),
        ('hk', "Bank Code"),
        ('jp', "Zengin Branch Code"),
        ('sa', "Bank SARIE ID"),
        ('mx', "ABM Code"),
        ('pe', "Branch Code"),
        ('ae', "Routing Code Agent ID"),
        ('gb', "Sort Code"),
        ('us', "Routing Number"),
    ], required=True, compute='_compute_labels', precompute=True, store=True, readonly=False)
    clearing_number = fields.Char('Bank Domestic ID')
    is_sepa_bank_account = fields.Boolean(compute='_compute_is_sepa_bank_account', help="Used to show/hide clearing number from the view because sepa banks don't have clearing number")

    sequence = fields.Integer(default=10)
    company_id = fields.Many2one('res.company', 'Company')
    note = fields.Text('Notes')
    color = fields.Integer(compute='_compute_color')

    _unique_number = models.Constraint(
        'unique(sanitized_acc_number, partner_id)',
        "The combination Account Number/Partner must be unique.",
    )

    @api.constrains('clearing_number_label', 'clearing_number')
    def _check_clearing_number(self):
        for bank in self.filtered(lambda b: b.clearing_number):
            label = bank.clearing_number_label
            if label == 'au' and (test_bsb := re.sub(r'( |-)', '', bank.clearing_number)) and (len(test_bsb) != 6 or not test_bsb.isdigit()):
                raise ValidationError(self.env._('BSB is not valid (expected format is "NNN-NNN"). Please rectify.'))
            if label == 'hk' and len(bank.clearing_number) != 3:
                raise ValidationError(self.env._("Bank Code length must be 3."))
            if label == 'jp' and (len(bank.clearing_number) != 3 or not bank.clearing_number.isdecimal()):
                raise ValidationError(self.env._("Zengin Branch Code must consist of 3 digits."))
            if label == 'sa' and (len(bank.clearing_number) != 4 or not bank.clearing_number.isalpha() or not bank.clearing_number.isupper()):
                raise ValidationError(self.env._("Bank SARIE ID must consist of 4 upper case English letter."))
            if label == 'us' and not re.match(r'^\d{1,9}$', bank.clearing_number):
                raise ValidationError(self.env._("Routing Number should only contain numbers (maximum 9 digits)."))

    def _get_clearing_number(self, clearing_number_label):
        if not self:
            return None
        self.ensure_one()
        return self.clearing_number_label == clearing_number_label and self.clearing_number

    @api.depends('country_code')
    def _compute_labels(self):
        acc_number_countries = dict(self._fields['acc_number_label'].selection)
        clearing_number_countries = dict(self._fields['clearing_number_label'].selection)
        for bank in self:
            country_code = (bank.country_code or '').lower()
            if not bank.acc_number_label:
                bank.acc_number_label = country_code if country_code in acc_number_countries else 'all'
            if not bank.clearing_number_label:
                bank.clearing_number_label = country_code if country_code in clearing_number_countries else 'all'

    @api.depends('bank_country_id')
    def _compute_is_sepa_bank_account(self):
        sepa_countries = self.env.ref('base.sepa_zone').country_ids
        for bank in self:
            bank.is_sepa_bank_account = bank.bank_country_id in sepa_countries

    @api.depends('acc_number')
    def _compute_sanitized_acc_number(self):
        for bank in self:
            bank.sanitized_acc_number = sanitize_account_number(bank.acc_number)

    @api.depends('partner_id.country_id', 'company_id.country_id')
    def _compute_bank_country_id(self):
        for bank in self:
            if not bank.bank_country_id:
                bank.bank_country_id = bank.partner_id.country_id or bank.company_id.country_id or self.env.company.country_id

    def open_linked_partner_id(self):
        return self.partner_id._get_records_action()

    def _search_acc_number(self, operator, value):
        if operator in ('in', 'not in'):
            value = [sanitize_account_number(i) for i in value]
        else:
            value = sanitize_account_number(value)
        return [('sanitized_acc_number', operator, value)]

    @api.depends('acc_number')
    def _compute_acc_type(self):
        for bank in self:
            bank.acc_type = bank.retrieve_acc_type(bank.acc_number)

    @api.depends('partner_id.name')
    def _compute_account_holder_name(self):
        for bank in self:
            if not bank.acc_holder_name:
                bank.acc_holder_name = bank.partner_id.name

    @api.model
    def retrieve_acc_type(self, acc_number):
        """ To be overridden by subclasses in order to support other account_types.
        """
        return 'bank'

    @api.depends('acc_number', 'bank_name')
    def _compute_display_name(self):
        for acc in self:
            acc.display_name = f'{acc.acc_number} - {acc.bank_name}' if acc.bank_name else acc.acc_number

    @api.depends('bank_country_id', 'partner_id.country_id')
    def _compute_country_id(self):
        for acc in self:
            acc.country_id = acc.bank_country_id or acc.partner_id.country_id or self.env.company.country_id
            acc.country_code = acc.country_id.code

    @api.depends('allow_out_payment')
    def _compute_color(self):
        for bank in self:
            bank.color = 10 if bank.allow_out_payment else 1

    def _sanitize_vals(self, vals):
        if 'sanitized_acc_number' in vals:  # do not allow to write on sanitized directly
            vals['acc_number'] = vals.pop('sanitized_acc_number')
        if 'acc_number' in vals:
            vals['sanitized_acc_number'] = sanitize_account_number(vals['acc_number'])
        if vals.get('bank_bic'):
            vals['bank_bic'] = vals['bank_bic'].upper()

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            self._sanitize_vals(vals)
        return super().create(vals_list)

    def write(self, vals):
        self._sanitize_vals(vals)
        return super().write(vals)

    @api.onchange('bank_country_id')
    def _onchange_bank_country_id(self):
        if self.bank_country_id and self.bank_country_id != self.bank_state_id.country_id:
            self.bank_state_id = False

    @api.onchange('bank_state_id')
    def _onchange_bank_state_id(self):
        if self.bank_state_id.country_id:
            self.bank_country_id = self.bank_state_id.country_id

    def unlink(self):
        """
            Instead of deleting a bank account, we want to archive it since we cannot delete bank account that is linked
            to any entries
        """
        self.action_archive()
        return True
