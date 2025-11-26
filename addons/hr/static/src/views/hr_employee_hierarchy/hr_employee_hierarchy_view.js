import { registry } from "@web/core/registry";

import { hierarchyView } from "@web_hierarchy/hierarchy_view";
import { HrEmployeeHierarchyRenderer } from "@hr/views/hr_employee_hierarchy/hr_employee_hierarchy_renderer";
import { HrEmployeeHierarchyModel } from "@hr/views/hr_employee_hierarchy/hr_employee_hierarchy_model";
import { HrEmployeeHierarchyController } from "@hr/views/hr_employee_hierarchy/hr_employee_hierarchy_controller";

export const hrEmployeeHierarchyView = {
    ...hierarchyView,
    Renderer: HrEmployeeHierarchyRenderer,
    Model: HrEmployeeHierarchyModel,
    Controller: HrEmployeeHierarchyController,
};

registry.category("views").add("hr_employee_hierarchy", hrEmployeeHierarchyView);
