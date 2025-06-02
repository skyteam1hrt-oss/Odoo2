import { patch } from '@web/core/utils/patch';
import { FormOption } from "@website/builder/plugins/form/form_option";

patch(FormOption.prototype, {
    getExcludedModelKeys() {
        return [...super.getExcludedModelKeys(), "donation_form"];
    }
});
