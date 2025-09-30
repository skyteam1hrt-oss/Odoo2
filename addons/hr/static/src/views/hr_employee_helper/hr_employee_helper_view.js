import { Component } from "@odoo/owl";
import { HrEmployeeHelperState } from "@hr/core/common/hr_employee_helper/hr_employee_helper_state";
import { HrEmployeeOnboardingHelper } from "@hr/views/hr_employee_helper/hr_employee_onboarding_helper_view";
import { HrEmployeePrivateOnboardingHelper } from "@hr/views/hr_employee_helper/hr_employee_private_onboarding_helper_view";
import { HrEmployeeRegularHelper } from "@hr/views/hr_employee_helper/hr_employee_regular_helper_view";

/**
 * Either:
 * - Hide
 * - Display the onboarding helper
 * - Display the regular helper
 */
export class HrEmployeeHelperView extends Component {
    static template = "hr.EmployeeHelper";
    static props = {
        helperState: { type: HrEmployeeHelperState },
    };
    static components = {
        HrEmployeeRegularHelper,
        HrEmployeeOnboardingHelper,
        HrEmployeePrivateOnboardingHelper,
    };

    get showRegularHelper() {
        const state = this.props.helperState;
        return !state.hideHelper && state.isRegular;
    }

    get showOnboardingHelper() {
        const state = this.props.helperState;
        return !state.hideHelper && state.isOnboarding;
    }

    get showOnboardingLoadSample() {
        const state = this.props.helperState;
        return !state.hideHelper && state.showOnboardingLoadSample;
    }
}
