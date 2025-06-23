import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";
import { BuilderSelect } from "./builder_select";
import { BuilderNumberInput } from "@html_builder/core/building_blocks/builder_number_input";
import { BuilderTextInput } from "@html_builder/core/building_blocks/builder_text_input";

const unifiedProps = {
    ...BuilderNumberInput.props,
    ...BuilderTextInput.props,
    default: { type: [String, Number], optional: true },
};

export class BuilderInputSelect extends BuilderSelect {
    static template = "html_builder.BuilderInputSelect";
    static props = {
        ...BuilderSelect.props,
        ...unifiedProps,
        type: { type: String, optional: true },
    };

    get customInputComponent() {
        if (this.props.type === "number") {
            return BuilderNumberInput;
        } else {
            return BuilderTextInput;
        }
    }

    get customInputProps() {
        const componentPropsKeys = Object.keys(this.customInputComponent.props);
        const componentProps = Object.fromEntries(
            Object.entries(this.props).filter(([key]) => componentPropsKeys.includes(key))
        );
        return {
            ...componentProps,
            onFocus: this.onFocusInput.bind(this),
        };
    }

    onInputKeydown(ev) {
        if (ev.key === "Enter" || ev.key === "Tab") {
            this.dropdown.close();
        }
    }

    onClick() {
        this.dropdown.open();
    }

    onFocusInput(ev) {
        ev.target.select();
    }
}

class BuilderInputSelectPlugin extends Plugin {
    static id = "BuilderInputSelectPlugin";

    resources = {
        builder_components: {
            BuilderInputSelect,
        },
    };
}

registry.category("builder-plugins").add(BuilderInputSelectPlugin.id, BuilderInputSelectPlugin);
