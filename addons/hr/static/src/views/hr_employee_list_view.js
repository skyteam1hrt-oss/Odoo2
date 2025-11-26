import { onWillStart } from "@odoo/owl";

import { registry } from "@web/core/registry";
import { listView } from "@web/views/list/list_view";
import { ListRenderer } from "@web/views/list/list_renderer";
import { useService } from "@web/core/utils/hooks";
import { ListController } from "@web/views/list/list_controller";

import { HrEmployeeHelperView } from "@hr/views/hr_employee_helper/hr_employee_helper_view";
import { getHrEmployeeHelper } from "@hr/core/common/hr_employee_helper/hr_employee_helper";
import { useArchiveEmployee } from "./archive_employee_hook";

export class EmployeeListController extends ListController {
    setup() {
        super.setup();
        this.archiveEmployee = useArchiveEmployee();
    }

    getStaticActionMenuItems() {
        const menuItems = super.getStaticActionMenuItems();
        const selectedRecords = this.model.root.selection;

        menuItems.archive.callback = this.archiveEmployee.bind(
            this,
            selectedRecords.map(({ resId }) => resId)
        );
        return menuItems;
    }

    async createRecord() {
        await this.props.createRecord();
    }
}

export class EmployeeListRenderer extends ListRenderer {
    static template = "hr.EmployeeListRenderer";
    static components = {
        ...ListRenderer.components,
        HrEmployeeHelperView,
    };

    setup() {
        super.setup();
        this.state.helper = null;
        this.orm = useService("orm");
        onWillStart(async () => {
            this.state.helper = await getHrEmployeeHelper(this.orm, this._hasEmployeeRights);
        });
    }

    // Wether the user can create an employee and load employee sample data
    get _hasEmployeeRights() {
        return this.props.list._config.resModel == "hr.employee";
    }

    get _employeeNames() {
        if (this.props.list.model.useSampleModel) {
            return [];
        }
        return this.env.model.root.records.map((record) => record.data.name);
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

registry.category("views").add("hr_employee_list", {
    ...listView,
    Renderer: EmployeeListRenderer,
    Controller: EmployeeListController,
});
