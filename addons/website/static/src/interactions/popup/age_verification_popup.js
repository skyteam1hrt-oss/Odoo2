import { registry } from "@web/core/registry";
import { Popup } from "@website/interactions/popup/popup";

const { DateTime } = luxon;

export class AgeVerificationPopup extends Popup {
    static selector = ".s_popup.s_age_verification_popup";
    dynamicContent = {
        ...this.dynamicContent,
        ".o_age_verification_yes_btn": {
            "t-on-click.prevent": this.hidePopup,
        },
        ".o_age_verification_no_btn": {
            "t-on-click.prevent": () => {
                this.showAlert = true;
            },
        },
        ".o_age_verify_btn": {
            "t-on-click.prevent": this.verifyAge,
        },
        "#verification_error": {
            "t-att-class": () => ({
                "d-none": !this.showAlert,
                "d-flex": this.showAlert,
                show: this.showAlert,
            }),
        },
        "#verification_error span": {
            "t-out": () => this.modalEl.dataset.errorMessage,
        },
        ".o_age_verification_birth_year": {
            "t-att-max": () => new Date().getFullYear(),
        },
        ".form-control": {
            "t-att-class": () => ({ "is-invalid": this.inputError }),
        },
    };

    setup() {
        super.setup();
        this.yearInputEl = this.el.querySelector(".o_age_verification_birth_year");
        this.inputError = false;
        this.showAlert = false;
    }

    start() {
        super.start();
        this.prepareDateFields();
    }

    destroy() {
        this.datepickerobj?.close();
        this.datepickerobj?.disable();
        super.destroy();
    }

    prepareDateFields() {
        const dateInputEl = this.el.querySelector(".o_age_verification_birth_date");
        if (!dateInputEl) {
            return;
        }
        this.datepickerobj = this.services.datetime_picker.create({
            target: dateInputEl,
            pickerProps: {
                type: "date",
                minDate: DateTime.local(1900, 1, 1),
                maxDate: DateTime.now(),
            },
        });
        this.registerCleanup(this.datepickerobj.enable());
    }

    calculateAge(birthDate) {
        const today = new Date();
        const age = today.getFullYear() - birthDate.getFullYear();
        const hasBirthdayPassed =
            today.getMonth() > birthDate.getMonth() ||
            (today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate());
        return hasBirthdayPassed ? age : age - 1;
    }

    canBtnPrimaryClosePopup(primaryBtnEl) {
        return false;
    }

    verifyAge() {
        const dateInputVal = this.datepickerobj?.state.value;
        const yearInputVal = this.yearInputEl?.value;
        if (!dateInputVal && !yearInputVal) {
            this.inputError = true;
            return;
        }
        this.inputError = false;
        const dateValue = dateInputVal ? dateInputVal : parseInt(yearInputVal);
        const birthDate =
            dateValue instanceof DateTime
                ? new Date(dateValue.year, dateValue.month - 1, dateValue.day)
                : new Date(dateValue, 0, 1);
        const age = this.calculateAge(birthDate);
        const minAge = parseInt(this.modalEl.dataset.minAge);
        if (age < minAge) {
            this.showAlert = true;
        } else {
            this.showAlert = false;
            this.hidePopup();
        }
    }
}

registry
    .category("public.interactions")
    .add("website.age_verification_popup", AgeVerificationPopup);
