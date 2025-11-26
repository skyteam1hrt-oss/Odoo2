import { user } from "@web/core/user";
import { HrEmployeeHelperState } from "@hr/core/common/hr_employee_helper/hr_employee_helper_state";

/**
 * Factory that instantiates an `HrEmployeeHelper` using an ORM object
 * @param {Boolean} hasEmployeeRights Wether the user has the rights to create employee and load employee sample data
 * @returns {HrEmployeeHelper}
 */
export async function getHrEmployeeHelper(orm, hasEmployeeRights) {
    const isMainCompany =
        // If there are more than one selected companies, then the onboarding is considered complete
        user.context.allowed_company_ids.length == 1 &&
        (await orm.call("hr.employee", "is_main_company", [user.context.allowed_company_ids]));
    const isSampleLoaded = await orm.call("hr.employee", "has_demo_data");
    return new HrEmployeeHelper(isMainCompany, isSampleLoaded, hasEmployeeRights);
}

export class HrEmployeeHelper {
    constructor(isOnboarding, isSampleLoaded, hasEmployeeRights) {
        this._isOnboarding = isOnboarding;
        this._isSampleLoaded = isSampleLoaded;
        // Wether the user has the rights to create employee and load employee sample data
        this._hasEmployeeRights = hasEmployeeRights;
    }

    /**
     * @param {Array<String>} employeeNames Names of the displayed employees (after applying search filters)
     * @param {Boolean} isSearching Wether there are active search filters or not
     * @returns {HrEmployeeHelperState}
     */
    getState(employeeNames, isSearching) {
        const employeeNbr = employeeNames.length;
        if (employeeNbr > 0) {
            return new HrEmployeeHelperState("hide");
        }

        if (!this._isOnboarding) {
            if (isSearching) {
                return new HrEmployeeHelperState("showSearchNoResults");
            }
            return new HrEmployeeHelperState("showEmpty");
        }

        if (this._hasEmployeeRights) {
            if (!this._isSampleLoaded && !isSearching) {
                return new HrEmployeeHelperState("showOnboardingLoadSample");
            }
            return new HrEmployeeHelperState("showOnboardingEmpty");
        }

        if (!isSearching) {
            return new HrEmployeeHelperState("showOnboardingMessage");
        }
        return new HrEmployeeHelperState("showOnboardingEmpty");
    }
}
