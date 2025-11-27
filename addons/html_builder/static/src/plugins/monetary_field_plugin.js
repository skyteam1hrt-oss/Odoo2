import { Plugin } from "@html_editor/plugin";
import { fillEmpty } from "@html_editor/utils/dom";
import { closestElement } from "@html_editor/utils/dom_traversal";
import { registry } from "@web/core/registry";

const monetarySel = "[data-oe-field][data-oe-type=monetary]";

export class MonetaryFieldPlugin extends Plugin {
    static id = "monetaryField";
    static dependencies = ["dom", "selection"];
    /** @type {import("plugins").BuilderResources} */
    resources = {
        content_editable_selectors: `${monetarySel} .oe_currency_value`,
        content_not_editable_selectors: monetarySel,

        /**Handlers */
        beforeinput_handlers: this.onBeforeInput.bind(this),
        /**Overrides */
        paste_unsupported_html_overrides: this.handleUnsupportedHtml.bind(this),
    };

    setup() {
        const handleEvent = (ev, condition) => {
            const fieldEl = ev.target.closest(monetarySel);
            const amountEl = fieldEl?.querySelector(".oe_currency_value");
            if (amountEl?.isContentEditable && condition({ fieldEl, amountEl })) {
                this.dependencies.selection.setSelection({
                    anchorNode: amountEl,
                    anchorOffset: 0,
                    focusNode: amountEl,
                    focusOffset: amountEl.childNodes.length,
                });
            }
        };
        this.addDomListener(this.editable, "focusin", (ev) =>
            handleEvent(ev, ({ fieldEl }) => fieldEl !== ev.relatedTarget?.closest(monetarySel))
        );
        this.addDomListener(this.editable, "click", (ev) =>
            handleEvent(
                ev,
                ({ amountEl }) =>
                    !this.dependencies.selection
                        .getTargetedNodes()
                        .some((node) => amountEl.contains(node))
            )
        );
    }

    onBeforeInput(ev) {
        const monetaryField = closestElement(ev.target, "span.oe_currency_value");
        if (!monetaryField || !ev.data) {
            return;
        }

        // Allow only digits or first decimal point.
        const hasDecimal = monetaryField.textContent.includes(".");
        const isValidInput = /\d/.test(ev.data) || (ev.data === "." && !hasDecimal);

        if (!isValidInput) {
            ev.preventDefault();
        }
    }

    handleUnsupportedHtml(selection, text) {
        const monetaryField = closestElement(selection.anchorNode, "span.oe_currency_value");
        if (!monetaryField) {
            return false;
        }

        // Clear selection and prepare field for insertion.
        this.dependencies.selection.extractContent(selection);
        fillEmpty(monetaryField);

        // Remove invalid chars, keep only first decimal if none exists.
        const hasDecimal = monetaryField.textContent.includes(".");
        const regex = hasDecimal ? /[^\d]/g : /[^\d.]|(?<!^[^.]*)\./g;
        const cleanText = text.replace(regex, "");

        this.dependencies.dom.insert(cleanText);
        return true;
    }
}

registry.category("builder-plugins").add(MonetaryFieldPlugin.id, MonetaryFieldPlugin);
