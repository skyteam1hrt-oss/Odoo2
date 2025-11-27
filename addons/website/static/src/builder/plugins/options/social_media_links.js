import { useDomState, BaseOptionComponent } from "@html_builder/core/utils";
import { onWillStart, useRef, useState } from "@odoo/owl";
import { useSortable } from "@web/core/utils/sortable_owl";

export class SocialMediaLinks extends BaseOptionComponent {
    static template = "website.SocialMediaLinks";
    static dependencies = ["socialMediaOptionPlugin", "history"];
    static selector = ".s_social_media";

    setup() {
        super.setup();

        const { reorderSocialMediaLink } = this.dependencies.socialMediaOptionPlugin;

        this.rootRef = useRef("root");
        this.domState = useDomState((editingElement) => ({
            presentLinks: [...editingElement.querySelectorAll(":scope > a[href]")].map(
                (element) => ({ element })
            ),
        }));

        this.nextId = 1001;
        this.ids = [];
        this.elIdsMap = new Map();
        this.idsElMap = new Map();

        // hack to trigger the rebuild
        this.reorderTriggered = useState({ trigger: 0 });

        useSortable({
            ref: this.rootRef,
            elements: "tr",
            handle: ".o_drag_handle",
            cursor: "grabbing",
            placeholderClasses: ["d-table-row"],

            onDrop: ({ next, element }) => {
                const elId = parseInt(element.dataset.id);
                const nextId = next?.dataset.id;

                const oldIdx = this.ids.findIndex((id) => id === elId);
                this.ids.splice(oldIdx, 1);

                let idx = this.ids.findIndex((id) => id == nextId);
                if (0 <= idx) {
                    this.ids.splice(idx, 0, elId);
                } else {
                    idx = this.ids.length;
                    this.ids.push(elId);
                }

                const newNext = this.ids[idx + 1]
                    ? this.idsElMap.get(this.ids[idx + 1])
                    : null;

                reorderSocialMediaLink({
                    editingElement: this.env.getEditingElement(),
                    element: this.idsElMap.get(elId),
                    elementAfter: newNext,
                });

                this.dependencies.history.addStep();
                this.reorderTriggered.trigger++;
            },
        });
    }

    /**
     */
    computeItems() {
        const itemsFromDom = this.domState.presentLinks.map((item, idx) => {
            let id = this.elIdsMap.get(item.element);
            if (!id) {
                id = this.nextId++;
            }
            return {
                id,
                element: item.element,
                domPosition: idx + 1,
            };
        });

        this.ids = [];
        this.elIdsMap = new Map();
        this.idsElMap = new Map();

        for (const item of itemsFromDom) {
            this.ids.push(item.id);
            this.elIdsMap.set(item.element, item.id);
            this.idsElMap.set(item.id, item.element);
        }
        let elementAfter = null;
        for (let i = itemsFromDom.length - 1; i >= 0; i--) {
            const item = itemsFromDom[i];
            item.nextLink = elementAfter;
            item.fabricatedKey = `${item.id}+${item.domPosition}`;
            elementAfter = item.element;
            delete item.element;
        }

        return itemsFromDom;
    }
}
