from odoo import models


class AccountEdiXmlUBLBIS3(models.AbstractModel):
    _inherit = 'account.edi.xml.ubl_bis3'

    def _get_delivery_vals_list(self, invoice):
        # EXTENDS account.edi.xml.ubl_bis3
        delivery_vals_list = super()._get_delivery_vals_list(invoice)
        customer = invoice.partner_shipping_id or invoice.partner_id

        if customer.account_peppol_gln:
            for delivery_vals in delivery_vals_list:
                delivery_vals.get('delivery_location_vals', {}).update({
                    'delivery_location_scheme_id': '0088',
                    'delivery_location_id': customer.account_peppol_gln,
                })

        return delivery_vals_list
