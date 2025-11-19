import { Component, onWillRender, toRaw, useRef } from "@odoo/owl";

import { isMobileOS } from "@web/core/browser/feature_detection";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
import { useCallActions } from "@mail/discuss/call/common/call_actions";
import { CALL_PROMOTE_FULLSCREEN } from "@mail/discuss/call/common/thread_model_patch";
import { attClassObjectToString } from "@mail/utils/common/format";
import { usePopover } from "@web/core/popover/popover_hook";
import { Tooltip } from "@web/core/tooltip/tooltip";
import { ActionList } from "@mail/core/common/action_list";

export class CallActionList extends Component {
    static components = { ActionList };
    static props = ["channel", "compact?"];
    static template = "discuss.CallActionList";

    setup() {
        super.setup();
        this.CALL_PROMOTE_FULLSCREEN = CALL_PROMOTE_FULLSCREEN;
        this.store = useService("mail.store");
        this.rtc = useService("discuss.rtc");
        this.pipService = useService("discuss.pip_service");
        this.callActions = useCallActions({ channel: () => this.props.channel });
        this.more = useRef("more");
        this.root = useRef("root");
        this.popover = usePopover(Tooltip, {
            position: "top-middle",
        });
        onWillRender(() => {
            const partition = toRaw(this.callActions).partition;
            const group2 = [];
            for (const groupActions of partition.group) {
                const sequenceGroup = groupActions[0].sequenceGroup;
                const maxQuickActions = sequenceGroup === 200 ? 0 : 4;
                const quickActions = groupActions.slice(0, maxQuickActions);
                const moreActions = groupActions.slice(maxQuickActions);
                const newGroup = moreActions?.length
                    ? [
                          ...quickActions,
                          this.callActions.more(
                              {
                                  actions: moreActions,
                                  btnClass: ({ owner }) =>
                                      attClassObjectToString({
                                          "o-discuss-CallActionList-pulse": Boolean(
                                              !owner.env.pipWindow &&
                                                  this.props.channel.promoteFullscreen ===
                                                      CALL_PROMOTE_FULLSCREEN.ACTIVE
                                          ),
                                      }),
                                  dropdownMenuClass: "m-0 mb-1",
                                  dropdownPosition: "top-end",
                                  name: this.MORE,
                              },
                              sequenceGroup
                          ),
                      ]
                    : quickActions;
                group2.push(newGroup);
            }
            this.actions = [...group2];
        });
    }

    get MORE() {
        return _t("More");
    }

    get isOfActiveCall() {
        return Boolean(this.props.channel.eq(this.rtc.channel));
    }

    get isSmall() {
        return Boolean(this.props.compact && this.rtc.isFullscreen);
    }

    get isMobileOS() {
        return isMobileOS();
    }
}
