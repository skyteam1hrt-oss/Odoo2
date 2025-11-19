import { Component, useRef, useState } from "@odoo/owl";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { toolbarButtonProps } from "@html_editor/main/toolbar/toolbar";
import {
    useDropdownAutoVisibility,
    useToolbarDropdownFocus,
} from "@html_editor/toolbar_dropdown_hook";
import { useChildRef } from "@web/core/utils/hooks";
import { useDropdownState } from "@web/core/dropdown/dropdown_hooks";

export class FontSelector extends Component {
    static template = "html_editor.FontSelector";
    static props = {
        ...toolbarButtonProps,
        getItems: Function,
        getDisplay: Function,
        onSelected: Function,
    };
    static components = { Dropdown, DropdownItem };

    setup() {
        this.items = this.props.getItems();
        this.state = useState(this.props.getDisplay());
        this.menuRef = useChildRef();
        useDropdownAutoVisibility(this.env.overlayState, this.menuRef);
        this.dropdown = useDropdownState();
        this.fontSelector = useRef("fontSelector");
        this.closedByEscape = useState({ value: true });
        useToolbarDropdownFocus(
            this.dropdown,
            this.fontSelector,
            this.closedByEscape,
            this.props.focusEditable
        );
    }

    onSelected(item) {
        this.props.onSelected(item);
        this.closedByEscape.value = false;
    }
}
