/**
 * Wraps the state of the `HrEmployeeHelper`.
 * Only one of those methods will return `True` at a given time :
 * - Hide the helper (`hideHepler` getter)
 * - Show regular helper (`isRegular` getter)
 * - Show onboarding helper (`isOnboarding` getter)
 */
export class HrEmployeeHelperState {
    constructor(state) {
        this._state = state;
    }

    get hideHelper() {
        return this._state == "hide";
    }

    get showSearchNoResults() {
        return this._state == "showSearchNoResults";
    }

    get showEmpty() {
        return this._state == "showEmpty";
    }

    // For employee.private only
    get showOnboardingLoadSample() {
        return this._state == "showOnboardingLoadSample";
    }

    // For employee.public only
    get showOnboardingMessage() {
        return this._state == "showOnboardingMessage";
    }

    get showOnboardingEmpty() {
        return this._state == "showOnboardingEmpty";
    }

    get isRegular() {
        return this._state == "showSearchNoResults" || this._state == "showEmpty";
    }

    get isOnboarding() {
        return (
            this._state == "showOnboardingLoadSample" ||
            this._state == "showOnboardingMessage" ||
            this._state == "showOnboardingEmpty"
        );
    }
}
