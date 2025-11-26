import { BaseOptionComponent, useDomState } from "@html_builder/core/utils";
import { basicHeaderOptionSettings } from "./basicHeaderOptionSettings";

export class HeaderBoxOption extends BaseOptionComponent {
    static template = "website.HeaderBoxOption";
    static applyTo = ".navbar:not(.d-none)";

    setup() {
        super.setup();
        this.domState = useDomState((editingElement) => ({
            withRoundCorner: !editingElement.classList.contains("o_header_force_no_radius"),
        }));
    }
}

Object.assign(HeaderBoxOption, basicHeaderOptionSettings);
