import { useChildRefs, useForwardRefsToParent, useScrollState } from "@mail/utils/common/hooks";
import { Component, reactive, useChildSubEnv, useRef, useState, xml } from "@odoo/owl";
import { useForwardRefToParent } from "@web/core/utils/hooks";
import { useDebounced } from "@web/core/utils/timing";

/**
 * @typedef {Object} Props
 * @property {any} [initialTabId] Id of the tab that should be active at the start.
 * @property {"v"|"h"} [direction] Direction of the tabs. "v" for vertical, "h" for horizontal.
 * @property {ReturnType<typeof import("@web/core/utils/hooks").useChildRef>} [ref] Ref function returned
 * by `useChildRef`. Used to forward the Tabs component ref to its parent.
 * @property {Record<string, any>} [slots]
 * @extends {Component<Props, Env>}
 */
export class Tabs extends Component {
    static template = "mail.Tabs";
    static props = {
        initialTabId: { type: String, optional: true },
        direction: { type: String, optional: true, validate: (d) => ["v", "h"].includes(d) },
        ref: { type: Function, optional: true },
        slots: { type: Object, optional: true },
    };
    static defaultProps = { direction: "v" };

    setup() {
        this.state = useState({ activeHeaderId: this.props.initialTabId });
        this.initialScrollDone = false;
        this.ensureActiveTab = useDebounced(this.ensureActiveTab.bind(this));
        this.headerRefs = reactive(useChildRefs(), this.ensureActiveTab);
        void this.headerRefs.size;
        this.navRef = useRef("nav");
        this.scrollState = useScrollState("nav");
        useForwardRefToParent("ref");
        const self = this;
        useChildSubEnv({
            tabsContext: {
                headerRefs: this.headerRefs,
                get direction() {
                    return self.props.direction;
                },
                isActive: (id) => this.state.activeHeaderId === id,
                setActiveTab: (id) => (this.state.activeHeaderId = id),
            },
        });
    }

    /**
     * Ensures that there is a valid active tab, selecting a new one if the current
     * active tab has been removed. Also handle scrolling to `initialTabId` if
     * needed.
     */
    async ensureActiveTab() {
        void this.headerRefs.size;
        let targetHeaderId;
        if (this.headerRefs.has(this.state.activeHeaderId)) {
            targetHeaderId = this.state.activeHeaderId;
            // Wait briefly for the state to update before scrolling.
            await new Promise(setTimeout);
            const headerEl = this.headerRefs.get(targetHeaderId).el;
            if (!this.initialScrollDone && headerEl) {
                headerEl.scrollIntoView({ behavior: "instant" });
                this.initialScrollDone = true;
            }
        } else {
            const indexToTabId = {};
            for (const [tabId, ref] of this.headerRefs.entries()) {
                indexToTabId[ref.el.dataset.index] = tabId;
            }
            targetHeaderId = indexToTabId[Math.min(...Object.keys(indexToTabId))];
        }
        this.state.activeHeaderId = targetHeaderId;
    }

    /**
     * Scrolls the tab navigation container by one full viewport (page/panel).
     *
     * @param {number} direction The direction to scroll (1 for forward, -1 for backward).
     */
    async scroll(direction) {
        const navEl = this.navRef.el;
        if (this.props.direction === "v") {
            navEl?.scrollBy({ top: navEl?.clientHeight * direction, behavior: "smooth" });
        } else {
            navEl?.scrollBy({ left: (navEl?.clientWidth - 2) * direction, behavior: "smooth" });
        }
    }
}

const TAB_HEADER_PROPS = ["id", "index", "title?", "slots?"];
export class InternalTabHeader extends Component {
    static template = "mail.InternalTabHeader";
    static props = [...TAB_HEADER_PROPS, "headerRefs"];

    setup() {
        super.setup(...arguments);
        this.root = useRef("root");
        useForwardRefsToParent("headerRefs", (props) => props.id, this.root);
    }

    onClick() {
        this.env.tabsContext.setActiveTab(this.props.id);
    }

    get isActive() {
        return this.env.tabsContext.isActive(this.props.id);
    }
}

/**
 * Owl doesn’t support dynamic slot names (`t-set-slot`). Tabs therefore define
 * two static slots: one for the headers and one for the content. To manage header
 * refs internally, we use `useForwardRefsToParent`. `TabHeader` is a thin wrapper
 * around `InternalTabHeader` that forwards these refs while keeping the external
 * API simple.
 */
export class TabHeader extends Component {
    static template = xml`<InternalTabHeader id="props.id" index="props.index" title="props.title" headerRefs="env.tabsContext.headerRefs"><t t-slot="default"/></InternalTabHeader>`;
    static components = { InternalTabHeader };
    static props = TAB_HEADER_PROPS;
}

export class TabPanel extends Component {
    static template = "mail.TabPanel";
    static props = ["id", "slots?"];
}
