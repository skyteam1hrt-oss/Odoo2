from odoo import _
from odoo.tools.translate import LazyTranslate

_lt = LazyTranslate(__name__)

NILVERA_HTTP_ERRORS = {
    400: {
        'title': _lt("Invalid Request"),
        'message': _lt("The data sent is not valid. Please review the required fields and try again."),
    },
    404: {
        'title': _lt("Document Not Found"),
        'message': _lt("The requested record could not be located in Nilvera. Please check the document number and try again."),
    },
    409: {
        'title': _lt("Conflict"),
        'message': _lt("The request already exists in the system. Please check if the document was submitted before."),
    },
    422: {
        'title': _lt("Unprocessable Entity"),
        'message': _lt("The request could not be processed due to validation errors."),
    },
}

NILVERA_SUB_ERROR_CODES = {
    # 404 NotFound errors
    3000: _lt("Tag for the Recipient Not Found."),
    3001: _lt("Tag for the Sender Not Found."),
    3017: _lt("You do not have a package with this code."),
    3030: _lt("API Not Found."),

    # 409 Conflict errors
    1000: _lt("The sent Tax Identification Number (TIN) does not match the company."),
    1001: _lt("Nilvera UUID (ETTN) is already registered in the system."),
    1004: _lt("This e-invoice has been previously added."),
    1005: _lt("The e-invoice series has been used before."),
    1015: _lt("The record has been added before."),

    # 422 UnprocessableEntity errors
    2000: _lt("You do not have sufficient credits."),
    2004: _lt("Record generation unsuccessful."),
    2015: _lt("Schema/Schematron error."),
    2024: _lt("The document scenario must be e-Archive."),
    2025: _lt("The recipient is an e-invoice taxpayer. The e-Archive invoice cannot be sent."),
    2051: _lt("The Sender is not an e-Invoice Payer."),
    2052: _lt("Buyer's Alias is Not in Use."),
    2053: _lt("The Buyer Became an e-Invoice Taxpayer."),
    2054: _lt("The Buyer is Not an E-Invoice Payer."),
    2057: _lt("An Error Occurred While Fetching E-Invoice Labels."),
    2059: _lt("E-Invoice Scenario Must Be Public."),
    2060: _lt("Invoice Scenario Must Be e-Archive Invoice."),
    2061: _lt("e-Invoice Scenario Should Not Be Public."),
    2063: _lt("Since the Invoice Scenario is an e-Archive Invoice, it cannot be sent to the e-Invoice sender."),
    2065: _lt("e-Invoice Serial Field Cannot Be Blank."),
    2075: _lt("Your Credit Package Has Expired."),
    2078: _lt("Your Credit Package Does Not Have Enough Credit."),
    2100: _lt("Series and Document Year Mismatch."),
}


def get_nilvera_error_message(status_code, sub_error_code=None):
    error_parts = []

    if status_code in NILVERA_HTTP_ERRORS:
        http_error = NILVERA_HTTP_ERRORS[status_code]
        error_parts.append(f"{http_error['title']}: {http_error['message']}")

    if sub_error_code and sub_error_code in NILVERA_SUB_ERROR_CODES:
        error_parts.append(f"\n{_('Error Code')} {sub_error_code}: {NILVERA_SUB_ERROR_CODES[sub_error_code]}")

    return "\n".join(error_parts) if error_parts else None


def format_nilvera_error_response(response):
    error_codes = []
    error_messages = []
    status_code = response.status_code
    response_json = response.json()

    if errors := response_json.get('Errors'):
        for error in errors:
            error_code = error.get('Code')
            error_codes.append(error_code)

            localized_msg = NILVERA_SUB_ERROR_CODES.get(error_code)
            if localized_msg:
                error_messages.append(f"{_('Error')} {error_code}: {localized_msg}")
            else:
                description = error.get('Description', '')
                detail = error.get('Detail', '')
                error_messages.append(f"{_('Error')} {error_code}: {description} - {detail}")

    if not error_messages and status_code in NILVERA_HTTP_ERRORS:
        http_error = NILVERA_HTTP_ERRORS[status_code]
        error_messages.append(f"{http_error['title']}: {http_error['message']}")

    final_message = "\n".join(error_messages) if error_messages else _("An error occurred while processing your request.")

    return final_message, error_codes
