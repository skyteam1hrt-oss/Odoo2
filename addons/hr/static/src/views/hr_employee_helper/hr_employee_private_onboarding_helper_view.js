import { Component } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
import { OnboardingHelperBlocks } from "@hr/views/onboarding/onboarding_helper_blocks";

/**
 * Either display a view with `Load sample` and `New Employee` button (props.showLoadSample is True)
 * OR
 * Display an "empty screen" (the onboarding blocks) (props.showLoadSample is False)
 */
export class HrEmployeePrivateOnboardingHelper extends Component {
    static template = "hr.EmployeePrivateOnboardingHelper";
    static props = {
        showLoadSample: { type: Boolean },
    };
    static components = { OnboardingHelperBlocks };

    setup() {
        super.setup();
        this._actionService = useService("action");
    }

    loadDemoData() {
        this._actionService.doAction("hr.action_hr_employee_load_demo_data");
    }

    loadNewEmployeeForm() {
        this._actionService.doAction({
            name: _t("Employees"),
            res_model: "hr.employee",
            type: "ir.actions.act_window",
            views: [[false, "form"]],
            view_mode: "form",
            target: "current",
        });
    }
}
