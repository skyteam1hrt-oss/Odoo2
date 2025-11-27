import { beforeEach, describe, expect, test } from "@odoo/hoot";
import { animationFrame, tick } from "@odoo/hoot-dom";
import { mockDate } from "@odoo/hoot-mock";
import { setupInteractionWhiteList, startInteractions } from "@web/../tests/public/helpers";
import { contains, defineStyle, mockService } from "@web/../tests/web_test_helpers";

const { DateTime } = luxon;

setupInteractionWhiteList("website.age_verification_popup");
describe.current.tags("interaction_dev");

/**
 * @param {Object} [options]
 * @param {string} [options.confirmationType]
 * @param {number} [options.minAge]
 * @param {string} [options.errorMessage]
 * @returns {string} Age verification popup template
 */
function getTemplate(options = {}) {
    const {
        confirmationType = "yes_or_no",
        minAge = 18,
        errorMessage = "You are not old enough to access this page !",
    } = options;

    const TEMPLATES = {
        yes_or_no: /* html */ `
            <div class="d-flex justify-content-center gap-2">
                <a class="o_age_verification_yes_btn btn btn-primary flex-fill oe_unremovable">Yes</a>
                <a class="o_age_verification_no_btn btn btn-secondary flex-fill oe_unremovable">No</a>
            </div>
        `,
        birth_year: /* html */ `
            <div class="d-flex justify-content-center gap-2">
                <input
                    type="number"
                    class="form-control flex-grow-1 w-auto o_age_verification_birth_year"
                    step="1"
                    min="1900"
                    placeholder="Enter year"
                />
                <a class="o_age_verify_btn btn btn-primary oe_unremovable flex-grow-1">Verify</a>
            </div>
        `,
        birth_date: /* html */ `
            <div>
                <div class="s_website_form_date input-group date">
                    <input
                        type="text"
                        class="form-control datetimepicker-input o_age_verification_birth_date"
                        name="birth_date"
                        required="true"
                        placeholder="Entet your birth date"
                    />
                    <div class="input-group-text o_input_group_date_icon"><i class="fa fa-calendar"></i></div>
                </div>
                <a class="o_age_verify_btn btn btn-primary oe_unremovable my-2">Verify</a>
            </div>
        `,
    };

    const selectedTemplate = TEMPLATES[confirmationType];

    return /* html */ `<div class="s_popup s_age_verification_popup o_snippet_invisible" data-vcss="001" data-snippet="s_age_verification_popup" data-name="Age Verification Popup" id="sAgeVerificationPopup" data-invisible="1">
        <div class="modal fade s_popup_middle s_popup_restrict_close modal_shown" style="background-color: var(--black-50) !important; backdrop-filter: blur(10px); z-index: 9999 !important; display: none;" data-age-confirmation="${confirmationType}" data-min-age="${minAge}" data-error-message="${errorMessage}" data-show-after="0" data-display="afterDelay" data-consents-duration="30" data-bs-focus="false" data-bs-backdrop="false" data-bs-keyboard="false" tabindex="-1" role="dialog">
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
                                ${selectedTemplate}
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </div>
    `;
}

const modal = "#sAgeVerificationPopup .modal";
const verifyBtn = `${modal} .o_age_verify_btn`;
const modalErrorMessage = `${modal} #verification_error span`;

async function setupAgeVerificationPopup(options = {}) {
    const { core } = await startInteractions(getTemplate(options));
    await tick();
    await animationFrame();
    expect(core.interactions).toHaveLength(1);
    expect(modal).toBeVisible();
    expect(modalErrorMessage).not.toBeVisible();
    return core;
}

describe("Age Verification Popup", () => {
    beforeEach(() => {
        defineStyle(/* css */ `* { transition: none !important; }`);
    });

    test("Yes button closes popup and No button displays the error message", async () => {
        await setupAgeVerificationPopup();
        await contains(`${modal} .o_age_verification_no_btn`).click();
        expect(modalErrorMessage).toBeVisible();
        expect(modalErrorMessage).toHaveText("You are not old enough to access this page !");
        await contains(`${modal} .o_age_verification_yes_btn`).click();
        expect(modal).not.toBeVisible();
    });

    test("Using birth year input, Verify button closes popup when age meets minimum", async () => {
        mockDate("2025-11-14 12:00:00");
        await setupAgeVerificationPopup({
            confirmationType: "birth_year",
            minAge: 20,
            errorMessage: "Invalid Age test",
        });
        expect(`${modal} .o_age_verification_birth_year.is-invalid`).toHaveCount(0);
        await contains(verifyBtn).click();
        expect(`${modal} .o_age_verification_birth_year.is-invalid`).toHaveCount(1);
        await contains(`${modal} .o_age_verification_birth_year`).edit("2006");
        await contains(verifyBtn).click();
        expect(modalErrorMessage).toBeVisible();
        expect(modalErrorMessage).toHaveText("Invalid Age test");
        await contains(`${modal} .o_age_verification_birth_year`).edit("2000");
        await contains(verifyBtn).click();
        expect(modal).not.toBeVisible();
    });

    test("Using birth date input, Verify button closes popup when age meets minimum", async () => {
        mockDate("2025-11-14 12:00:00");
        let pickerInstance;
        mockService("datetime_picker", {
            create() {
                pickerInstance = {
                    state: { value: null },
                    enable() {
                        return () => {};
                    },
                    disable() {},
                    close() {},
                };
                return pickerInstance;
            },
        });
        await setupAgeVerificationPopup({
            confirmationType: "birth_date",
            minAge: 20,
            errorMessage: "Invalid Age test",
        });
        expect(`${modal} .o_age_verification_birth_date.is-invalid`).toHaveCount(0);
        await contains(verifyBtn).click();
        expect(`${modal} .o_age_verification_birth_date.is-invalid`).toHaveCount(1);
        pickerInstance.state.value = DateTime.local(2006, 1, 1);
        await contains(verifyBtn).click();
        expect(modalErrorMessage).toBeVisible();
        expect(modalErrorMessage).toHaveText("Invalid Age test");
        pickerInstance.state.value = DateTime.local(2004, 1, 1);
        await contains(verifyBtn).click();
        expect(modal).not.toBeVisible();
    });
});
