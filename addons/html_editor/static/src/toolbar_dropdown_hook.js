import { useEffect, useState } from "@odoo/owl";

export function useDropdownAutoVisibility(overlayState, popoverRef) {
    if (!overlayState) {
        return;
    }
    const state = useState(overlayState);
    useEffect(
        () => {
            if (popoverRef.el) {
                if (!state.isOverlayVisible) {
                    popoverRef.el.style.visibility = "hidden";
                } else {
                    popoverRef.el.style.visibility = "visible";
                }
            }
        },
        () => [state.isOverlayVisible]
    );
}

/**
 * Restores focus correctly after a toolbar dropdown closes.
 *
 * Behavior:
 * - Closing with Escape → focus returns to the dropdown button.
 * - Closing after a selection → focus returns to the editable.
 *
 * @param {DropdownState} dropdown
 * @param {Ref} toolbarButtonRef
 * @param {State<boolean>} escapeFlag   // { value: true/false }
 * @param {Function} focusEditable
 */
export function useToolbarDropdownFocus(dropdown, toolbarButtonRef, escapeFlag, focusEditable) {
    useEffect(
        () => {
            const originalOpen = dropdown.open.bind(dropdown);
            const originalClose = dropdown.close.bind(dropdown);

            dropdown.open = () => {
                focusEditable();
                escapeFlag.value = true;

                originalOpen();
                toolbarButtonRef.el?.focus();
            };

            dropdown.close = () => {
                originalClose();

                if (escapeFlag.value) {
                    // Closed by Escap key
                    toolbarButtonRef.el?.focus();
                } else {
                    // Closed by dropdown item selection
                    focusEditable();
                }
            };

            return () => {
                dropdown.open = originalOpen;
                dropdown.close = originalClose;
            };
        },
        () => [dropdown.isOpen]
    );
}
