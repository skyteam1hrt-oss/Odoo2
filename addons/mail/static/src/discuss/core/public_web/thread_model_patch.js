import { Thread } from "@mail/core/common/thread_model";
import { fields } from "@mail/model/misc";

import { patch } from "@web/core/utils/patch";

/** @type {import("models").Thread} */
const threadPatch = {
    setup() {
        super.setup(...arguments);
        this.appAsUnreadChannels = fields.One("DiscussApp", {
            compute() {
                return this.channel?.channel_type === "channel" && this.isUnread
                    ? this.store.discuss
                    : null;
            },
        });
        this.categoryAsThreadWithCounter = fields.One("DiscussAppCategory", {
            compute() {
                return this.displayInSidebar && this.importantCounter > 0
                    ? this.discussAppCategory
                    : null;
            },
        });
        this.discussAppCategory = fields.One("DiscussAppCategory", {
            compute() {
                if (this.channel?.self_member_id?.is_favorite) {
                    return this.store.discuss.favoriteCategory;
                }
                if (this.channel?.parent_channel_id) {
                    return;
                }
                if (this.channel?.discuss_category_id) {
                    return this.channel.discuss_category_id.appCategory;
                }
                // channel_type based categorization (including overrides) comes last
                return this._computeDiscussAppCategory();
            },
        });
        this.from_message_id = fields.One("mail.message");
        this.displayInSidebar = fields.Attr(false, {
            compute() {
                return (
                    this.displayToSelf ||
                    this.isLocallyPinned ||
                    this.channel?.sub_channel_ids.some((t) => t.displayInSidebar)
                );
            },
        });
    },
    get canLeave() {
        return !this.channel?.parent_channel_id && super.canLeave;
    },
    _computeDiscussAppCategory() {
        if (["group", "chat"].includes(this.channel?.channel_type)) {
            return this.store.discuss.chatCategory;
        }
        if (this.channel?.channel_type === "channel") {
            return this.store.discuss.channelCategory;
        }
    },
    get allowCalls() {
        return super.allowCalls && !this.channel?.parent_channel_id;
    },
    get isEmpty() {
        return !this.from_message_id && super.isEmpty;
    },
    onPinStateUpdated() {
        super.onPinStateUpdated();
        if (this.self_member_id?.is_pinned) {
            this.isLocallyPinned = false;
        }
        if (!this.self_member_id?.is_pinned && !this.isLocallyPinned) {
            this.channel.sub_channel_ids.forEach((c) => (c.isLocallyPinned = false));
        }
    },
    setAsDiscussThread() {
        super.setAsDiscussThread(...arguments);
        if (!this.displayToSelf && this.model === "discuss.channel") {
            this.isLocallyPinned = true;
        }
    },
};
patch(Thread.prototype, threadPatch);
