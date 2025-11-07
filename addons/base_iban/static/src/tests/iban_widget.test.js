import { defineBaseIbanModels } from "./base_iban_test_helpers";
import { DELAY } from "@base_iban/components/iban_widget/iban_widget";
import { test } from "@odoo/hoot";
import { advanceTime } from "@odoo/hoot-mock";
import {
    click,
    contains,
    insertText,
    openFormView,
    start,
    startServer,
} from "@mail/../tests/mail_test_helpers";
import { onRpc } from "@web/../tests/web_test_helpers";

defineBaseIbanModels();

const validIban = "BE12651194580992";
const invalidIban = "invalidIban!";

test.tags("focus required");
test("Iban Widget full flow", async () => {
    const pyEnv = await startServer();
    const partnerId = pyEnv["res.partner"].create({ name: "Awesome partner" });
    const bankId = pyEnv["res.partner.bank"].create({ acc_number: "", partner_id: partnerId });
    await start();
    onRpc("res.partner.bank", "check_iban", (params) => {
        const iban = params.args[1].replace(/\s/g, "");
        return iban === validIban;
    });
    await openFormView("res.partner.bank", bankId, {
        arch: `<form>
                <sheet>
                    <group>
                        <field name="acc_number" widget="iban"/>
                    </group>
                </sheet>
            </form>`,
    });
    await contains(".o_iban_input_with_validator");
    await contains(".o_iban", { count: 0 }); // "Shouldn't display any validation icon"
    await insertText(".o_iban_input_with_validator", invalidIban, { replace: true });
    await contains(".o_iban", { count: 0 }); // "Shouldn't change its state of display"
    await advanceTime(DELAY);
    await contains(".o_iban", { count: 0 }); // "Shouldn't contain a validation icon for invalid iban 400ms after edition"
    await click(".o_form_button_save");
    await contains(".o_iban", { count: 0 }); // "Shouldn't contain a validation icon for invalid iban at any time"
    await advanceTime(DELAY);
    await insertText(".o_iban_input_with_validator", validIban, { replace: true });
    await contains(".o_iban", { count: 0 }); // "Shouldn't change its state of display"
    await advanceTime(DELAY);
    await contains(".o_iban"); // "Should contain a validation icon 400ms after edition"
    await contains(".o_iban i.fa.fa-check"); // "The validation icon should be the successful one"
    await click(".o_form_button_save");
    await advanceTime(DELAY);
    await contains(".o_iban"); // "Should display validation icon at all time even when not editing"
});
