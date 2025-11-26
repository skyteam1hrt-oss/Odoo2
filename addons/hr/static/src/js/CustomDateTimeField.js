/** @odoo-module **/

import { DateTimeField } from "@web/views/fields/datetime/datetime_field";
import { registry } from "@web/core/registry";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { DateTimeOperation } from "@web/model/relational_model/operation";
import { areDatesEqual } from "@web/core/l10n/dates";
import { useState, useRef, useEffect, onWillRender } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";

export class DynamicMinDateTimeField extends DateTimeField {
    static props = {
        ...DateTimeField.props,
        minDateField: { type: String, optional: true },
    };

    setup() {
        const getPickerProps = () => {
            const value = this.getRecordValue();
            const pickerProps = {
                value,
                type: this.field.type,
            };

            if (this.props.minDateField) {
                const dynamicMin = this.props.record.data[this.props.minDateField];
                if (dynamicMin) {
                    pickerProps.minDate = dynamicMin;
                }
            }
            if (!pickerProps.minDate && this.props.minDate) {
                pickerProps.minDate = this.parseLimitDate(this.props.minDate);
            }
            return pickerProps;
        };

        const dateTimePicker = useDateTimePicker({
            target: "root",
            showSeconds: this.props.showSeconds,
            get pickerProps() {
                return getPickerProps();
            },
            onChange: () => {
                this.state.range = this.isRange(this.state.value);
            },
            onWillParseValues: (values) => {
                const parsedValues = values.map((value) => DateTimeOperation.parse(value));
                const toUpdate = {};
                if (parsedValues[0]) toUpdate[this.startDateField] = parsedValues[0];
                if (parsedValues[1]) toUpdate[this.endDateField] = parsedValues[1];
                if (Object.keys(toUpdate).length) {
                    this.props.record.update(toUpdate);
                    return true;
                }
                return false;
            },
            onClose: () => {
                this.picker.activeInput = "";
                this.state.value = this.getRecordValue();
            },
            onApply: async () => {
                const toUpdate = {};
                if (Array.isArray(this.state.value)) {
                    [toUpdate[this.startDateField], toUpdate[this.endDateField]] = this.state.value;
                } else {
                    toUpdate[this.props.name] = this.state.value;
                }
                for (const fieldName in toUpdate) {
                    if (areDatesEqual(toUpdate[fieldName], this.props.record.data[fieldName])) {
                        delete toUpdate[fieldName];
                    }
                }
                if (Object.keys(toUpdate).length) {
                    await this.props.record.update(toUpdate);
                }
            },
        });

        this.state = useState(dateTimePicker.state);
        this.picker = useState({ activeInput: "" });
        this.openPicker = dateTimePicker.open;
        this.startDate = useRef("start-date");
        this.endDate = useRef("end-date");

        useEffect(
            () => {
                [this.startDate, this.endDate].forEach((ref, index) => {
                    if (ref.el?.getAttribute("data-field") === this.picker.activeInput) {
                        ref.el.focus();
                        this.openPicker(index);
                    }
                });
            },
            () => [this.startDate.el?.tagName, this.endDate.el?.tagName, this.picker.activeInput]
        );

        onWillRender(() => this.triggerIsDirty());
        this.futureWarningMsg = _t("This date is in the future");
    }
}

export const dynamicMinDateField = {
    component: DynamicMinDateTimeField,
    displayName: _t("Date with Dynamic Min"),
    supportedTypes: ["date", "datetime"],

    fieldDependencies: ({ options }) => {
        const deps = [];
        if (options.min_date_field) {
            deps.push({ name: options.min_date_field, type: "datetime" });
        }
        return deps;
    },
    extractProps: ({ options }, dynamicInfo) => {
        return {
            minDateField: options.min_date_field,
            placeholder: options.placeholder,
        };
    },
};

registry.category("fields").add("date_dynamic_min", dynamicMinDateField);
