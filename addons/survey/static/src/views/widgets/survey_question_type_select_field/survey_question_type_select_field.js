import {
    BadgeSelectionField,
    badgeSelectionField,
} from "@web/views/fields/badge_selection/badge_selection_field";
import { registry } from "@web/core/registry";

export class SurveyQuestionTypeSelectField extends BadgeSelectionField {
    static template = "survey.SurveyQuestionTypeSelectField";
    static icons = {
        simple_choice: "fa-list-ol",
        text_box: "fa-bars",
        char_box: "fa-minus",
        numerical_box: "fa-hashtag",
        scale: "fa-smile-o",
        date: "fa-calendar-o",
        datetime: "fa-calendar",
        time: "fa-clock-o",
        matrix: "fa-th",
    };

    get options() {
        const allOptions = super.options; 
        return allOptions.filter(option => option[0] !== 'multiple_choice');
    }

    get string() {
        if (!this.props.record.data[this.props.name]) {
            return "";
        }
        return this.props.record.data[this.props.name] === "multiple_choice"
            ? this.options.find((o) => o[0] === 'simple_choice')[1]
            : this.options.find((o) => o[0] === this.props.record.data[this.props.name])[1];
    }

    get value() {
        const rawValue = super.value;
        return rawValue === "multiple_choice" ? "simple_choice" : rawValue;
    }
}

export const surveyQuestionTypeSelectField = {
    ...badgeSelectionField,
    component: SurveyQuestionTypeSelectField,
};

registry.category("fields").add("survey_question_type_select", surveyQuestionTypeSelectField);
