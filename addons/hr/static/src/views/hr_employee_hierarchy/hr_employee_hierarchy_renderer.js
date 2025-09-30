import { Avatar } from "@mail/views/web/fields/avatar/avatar";
import { useService } from "@web/core/utils/hooks";
import { onWillStart, useState } from "@odoo/owl";

import { getHrEmployeeHelper } from "@hr/core/common/hr_employee_helper/hr_employee_helper";
import { HierarchyRenderer } from "@web_hierarchy/hierarchy_renderer";
import { HrEmployeeHierarchyCard } from "./hr_employee_hierarchy_card";
import { HrEmployeeHelperView } from "@hr/views/hr_employee_helper/hr_employee_helper_view";

export class HrEmployeeHierarchyRenderer extends HierarchyRenderer {
    static template = "hr.HrEmployeeHierarchyRenderer";
    static components = {
        ...HierarchyRenderer.components,
        HierarchyCard: HrEmployeeHierarchyCard,
        Avatar,
        HrEmployeeHelperView,
    };

    setup() {
        super.setup();
        // TODO asssert there isn't already a state
        this.state = useState({ helper: null });
        this.orm = useService("orm");
        onWillStart(async () => {
            this.state.helper = await getHrEmployeeHelper(this.orm, this._hasEmployeeRights);
        });
        this.action = useService("action");
    }

    // Wether the user can create an employee and load employee sample data
    get _hasEmployeeRights() {
        return this.props.model.resModel == "hr.employee";
    }

    get employeesInCycleIds() {
        return this.props.model.nodesInCycle;
    }

    _displayEmployeesInCycle() {
        const { model } = this.props;
        const resModel = model.resModel;

        this.action.doAction({
            type: "ir.actions.act_window",
            res_model: resModel,
            domain: [["id", "in", this.employeesInCycleIds]],
            views: [
                [false, "list"],
                [false, "form"],
            ],
            target: "current",
        });
    }

    get _employeeNames() {
        if (this.props.model.useSampleModel) {
            return [];
        }
        return this.props.model.root.rootNodes.map((node) => node.data.name);
    }

    get _isSearching() {
        // Check if the user added some filters by comparing `_domain` to `globalDomain` which usually contains the default company domain
        return this.env.searchModel._domain.length - this.env.searchModel.globalDomain.length > 0;
    }

    get getHelperState() {
        return this.state.helper.getState(this._employeeNames, this._isSearching);
    }

    get hideHelper() {
        return this.getHelperState.hideHelper;
    }

    // Overriding this function to avoid displaying of the default ActionHelper
    get showNoContentHelper() {
        return false;
    }
}
