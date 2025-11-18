import { Plugin } from "@html_editor/plugin";
import { isBlock } from "@html_editor/utils/blocks";

export class OdooLinkSelectionPlugin extends Plugin {
    static id = "odooLinkSelection";
    /** @type {import("plugins").EditorResources} */
    resources = {
        eligible_link_for_zwnbsp_predicates: [
            (link) =>
                ![link, ...link.querySelectorAll("*")].some(
                    (el) => el.nodeName === "IMG" || isBlock(el)
                ),
        ],
        eligible_link_for_selection_indication_predicates: (link) => !link.matches(".btn"),
    };
}
