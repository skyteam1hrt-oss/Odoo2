import { Component } from "@odoo/owl";
import { OnboardingHelperBlocks } from "@hr/views/onboarding/onboarding_helper_blocks";

/**
 * Either display a view with `Load sample` and `New Employee` button (props.showLoadSample is True)
 * OR
 * Display an "empty screen" (the onboarding blocks) (props.showLoadSample is False)
 */
export class HrEmployeeOnboardingHelper extends Component {
    static template = "hr.EmployeeOnboardingHelper";
    static props = {
        showOnboardingMessage: { type: Boolean },
    };
    static components = { OnboardingHelperBlocks };
}
