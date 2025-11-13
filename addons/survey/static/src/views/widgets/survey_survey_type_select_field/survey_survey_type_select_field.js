import {
    BadgeSelectionWithFilterField,
    badgeSelectionFieldWithFilter,
} from "@web/views/fields/badge_selection_with_filter/badge_selection_field_with_filter";
import { registry } from "@web/core/registry";

export class SurveySurveyTypeSelectField extends BadgeSelectionWithFilterField {
    static template = "survey.SurveySurveyTypeSelectField";
    static icons = {
        survey: "fa-edit",
        live_session: "fa-bar-chart-o",
        assessment: "fa-mortar-board",
        custom:"fa-paint-brush",
        appraisal: "fa-star-half-empty",
        recruitment: "fa-suitcase",
    };
}

export const surveySurveyTypeSelectField = {
    ...badgeSelectionFieldWithFilter,
    component: SurveySurveyTypeSelectField,
};

registry.category("fields").add("survey_survey_type_select", surveySurveyTypeSelectField);
