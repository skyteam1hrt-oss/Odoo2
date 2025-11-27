import { useService } from "@web/core/utils/hooks";
import { useEffect, useRef } from "@odoo/owl";

/**
 * A reusable hook for easily adding/removing tooltips to elements.
 * @param {string} refName - The name of the ref to attach tooltip to.
 * @param {object} params - Tooltip parameters.
 */
export function useTooltip(refName, params) {
    const tooltip = useService("tooltip");
    const ref = useRef(refName);
    useEffect(
        (el) => {
            if (!el) {
                return;
            }
            const removeTooltip = tooltip.add(el, params);
            return () => {
                if (removeTooltip) {
                    removeTooltip();
                }
            };
        },
        () => [ref.el, params?.tooltip]
    );
    return ref;
}
