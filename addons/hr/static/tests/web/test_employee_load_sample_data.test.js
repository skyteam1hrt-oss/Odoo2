import { test, expect } from "@odoo/hoot";
import { HrEmployeeHelper } from "@hr/core/common/hr_employee_helper/hr_employee_helper";

test("HrEmployeeHelper hideHelper test", () => {
    const expected = "hide";
    const isOnboarding = true;
    const isSampleLoaded = false;
    let hasEmployeeRights = true;
    const employees = ["Employee 1", "Employee 2"];
    let isSearching = true;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        expected
    );

    // Whatever the changed value, as there are employees in the view, it should still hide the helper
    isSearching = false;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        expected
    );

    hasEmployeeRights = true;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        expected
    );
});

test("HrEmployeeHelper onboarding test", () => {
    const isOnboarding = true;
    let isSampleLoaded = false;
    let hasEmployeeRights = true;
    const employees = [];
    let isSearching = false;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        "showOnboardingLoadSample"
    );

    hasEmployeeRights = false;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        "showOnboardingMessage"
    );

    hasEmployeeRights = true;
    isSearching = true;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        "showOnboardingEmpty"
    );

    isSearching = false;
    isSampleLoaded = true;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        "showOnboardingEmpty"
    );
});

test("HrEmployeeHelper regular helper test", () => {
    const isOnboarding = false;
    const isSampleLoaded = false;
    const hasEmployeeRights = true;
    const employees = [];
    let isSearching = false;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        "showEmpty"
    );

    isSearching = true;
    _testHelperState(
        isOnboarding,
        isSampleLoaded,
        hasEmployeeRights,
        employees,
        isSearching,
        "showSearchNoResults"
    );
});

function _testHelperState(
    isOnboarding,
    isSampleLoaded,
    hasEmployeeRights,
    employees,
    isSearching,
    expected
) {
    const stateGetter = new HrEmployeeHelper(isOnboarding, isSampleLoaded, hasEmployeeRights);
    const helperState = stateGetter.getState(employees, isSearching);
    expect(helperState._state).toBe(expected, {
        message:
            `For isOnboarding: ${isOnboarding} - isSampleLoaded: ${isSampleLoaded} - hasEmployeeRights: ${hasEmployeeRights} - employeesNbr: ${employees.length} - ` +
            `isSearching: ${isSearching}  =====  Expected '${expected}', got '${helperState._state}'.`,
    });
}
