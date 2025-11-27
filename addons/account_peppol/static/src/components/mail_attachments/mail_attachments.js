/** @odoo-module **/

import { MailAttachments } from '@account/components/mail_attachments/mail_attachments';
import { patch } from "@web/core/utils/patch";

patch(MailAttachments.prototype, {
    getSendingMethodSupportedMimetypes() {
        // Extends from account
        let res = super.getSendingMethodSupportedMimetypes();
        res['peppol'] = [
            "application/pdf",
            "application/vnd.oasis.opendocument.spreadsheet",  // .ods
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",  // .xlsx
            "image/jpeg",
            "image/png",
            "text/csv",
        ];
        return res;
    },
});
