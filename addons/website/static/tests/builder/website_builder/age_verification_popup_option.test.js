import { expect, test } from "@odoo/hoot";
import { waitFor } from "@odoo/hoot-dom";
import { contains } from "@web/../tests/web_test_helpers";
import {
    defineWebsiteModels,
    setupWebsiteBuilder,
} from "@website/../tests/builder/website_helpers";

defineWebsiteModels();

const ageVerificationPopupTemplate = `<div class="s_popup s_age_verification_popup o_snippet_invisible" data-vcss="001" data-name="Age Verification Popup" data-snippet="s_age_verification_popup" id="sAgeVerificationPopup" data-invisible="1">
        <div class="modal fade s_popup_middle s_popup_restrict_close modal_shown show" style="background-color: var(--black-50) !important; backdrop-filter: blur(10px); z-index: 9999 !important; display:block;" aria-modal="true" data-min-age="18" data-error-message="You are not old enough to access this page !" data-show-after="0" data-display="afterDelay" data-consents-duration="30" data-bs-focus="false" data-bs-backdrop="false" data-bs-keyboard="false" tabindex="-1" role="dialog">
            <div class="modal-dialog">
                <div class="modal-content oe_structure">
                    <section>
                        <div id="verification_error" class="alert alert-danger p-2 align-items-center fade d-none" role="alert">
                            <span class="me-auto"/>
                        </div>
                        <div class="container text-center">
                            <h2>Are you 18 years or older?</h2>
                            <p>Our services are available only to adults of legal age.</p>
                            <div id="age_confirmation_block">
                                <div class="d-flex justify-content-center gap-2">
                                    <a class="o_age_verification_yes_btn btn btn-primary flex-fill oe_unremovable">Yes</a>
                                    <a class="o_age_verification_no_btn btn btn-secondary flex-fill oe_unremovable">No</a>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </div>`;

test("Age Verification Popup Options Works correctly", async () => {
    await setupWebsiteBuilder(ageVerificationPopupTemplate, {
        loadIframeBundles: true,
        loadAssetsFrontendJS: true,
    });
    await contains(".o_we_invisible_el_panel .o_we_invisible_entry").click();
    await waitFor(".options-container");
    expect("[data-label='Display']").toHaveCount(0);
    expect("[data-label='Delay']").toHaveCount(0);
    expect("[data-label='Confirmation'] .dropdown-toggle").toHaveText("Yes or No");
    expect(
        ":iframe #age_confirmation_block .o_age_verification_yes_btn + .o_age_verification_no_btn"
    ).toHaveCount(1);
    expect("[data-label='Minimum Age']").toHaveCount(0);
    await contains("[data-label='Confirmation'] .dropdown-toggle").click();
    await contains(".o-dropdown-item:contains('Birth Year')").click();
    expect(":iframe .o_age_verification_birth_year + .o_age_verify_btn.oe_unremovable").toHaveCount(
        1
    );
    expect("[data-label='Minimum Age'] input").toHaveValue("18");
    await contains("[data-label='Minimum Age'] input").edit("20");
    expect(":iframe .s_age_verification_popup .modal[data-min-age='20']").toHaveCount(1);
    await contains("[data-label='Confirmation'] .dropdown-toggle").click();
    await contains(".o-dropdown-item:contains('Birth Date')").click();
    expect(":iframe .o_age_verification_birth_date").toHaveCount(1);
    expect(":iframe .o_age_verify_btn.oe_unremovable").toHaveCount(1);
    expect("[data-label='Minimum Age'] input").toHaveCount(1);
    expect("[data-label='Error Message']").toHaveCount(0);
    await contains(".fa-eye-slash[data-action-id='setCustomErrorMessage']").click();
    await contains("[data-label='Error Message'] input").edit("Test Invalid Age Error Message");
    expect(
        ":iframe .s_age_verification_popup .modal[data-error-message='Test Invalid Age Error Message']"
    ).toHaveCount(1);
});
