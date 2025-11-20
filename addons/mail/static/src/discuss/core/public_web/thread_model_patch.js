import { Thread } from "@mail/core/common/thread_model";
import { fields } from "@mail/model/misc";
import { rpc } from "@web/core/network/rpc";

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
        this.isBusSubscribed = false;
        this.from_message_id = fields.One("mail.message");
        this.displayInSidebar = fields.Attr(false, {
            compute() {
                return Boolean(
                    this.displayToSelf ||
                        this.isLocallyPinned ||
                        this.channel?.sub_channel_ids.some((channel) => channel.displayInSidebar)
                );
            },
        });
        this.loadSubChannelsDone = false;
        /** @type {import("models").DiscussChannel|null} */
        this.lastSubChannelLoaded = null;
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
    get hasSubChannelFeature() {
        return ["channel", "group"].includes(this.channel?.channel_type);
    },
    get isEmpty() {
        return !this.from_message_id && super.isEmpty;
    },
    /**
     * @param {Object} [param0={}]
     * @param {import("models").Message} [param0.initialMessage]
     * @param {string} [param0.name]
     */
    async createSubChannel({ initialMessage, name } = {}) {
        const { store_data, sub_channel } = await rpc("/discuss/channel/sub_channel/create", {
            parent_channel_id: this.channel?.parent_channel_id?.id || this.id,
            from_message_id: initialMessage?.id,
            name,
        });
        this.store.insert(store_data);
        this.store["mail.thread"]
            .get({ model: "discuss.channel", id: sub_channel })
            .open({ focus: true });
    },
    /**
     * @param {*} param0
     * @param {string} [param0.searchTerm]
     * @returns {Promise<import("models").Thread[]|undefined>}
     */
    async loadMoreSubChannels({ searchTerm } = {}) {
        if (this.loadSubChannelsDone) {
            return;
        }
        const limit = 30;
        const { store_data, sub_channel_ids } = await rpc("/discuss/channel/sub_channel/fetch", {
            before: this.lastSubChannelLoaded?.id,
            limit,
            parent_channel_id: this.id,
            search_term: searchTerm,
        });
        this.store.insert(store_data);
        const channels = sub_channel_ids.map((subChannelId) =>
            this.store["discuss.channel"].get(subChannelId)
        );
        if (searchTerm) {
            // Ignore holes in the sub-channel list that may arise when
            // searching for a specific term.
            return;
        }
        const subChannels = channels.filter((channel) => this.eq(channel.parent_channel_id));
        this.lastSubChannelLoaded = subChannels.reduce(
            (min, channel) => (!min || channel.id < min.id ? channel : min),
            this.lastSubChannelLoaded
        );
        if (subChannels.length < limit) {
            this.loadSubChannelsDone = true;
        }
        return subChannels;
    },
    onPinStateUpdated() {
        super.onPinStateUpdated();
        if (this.self_member_id?.is_pinned) {
            this.isLocallyPinned = false;
        }
        if (this.isLocallyPinned) {
            if (!this.isBusSubscribed) {
                this.store.env.services["bus_service"].addChannel(this.busChannel);
                this.isBusSubscribed = true;
            }
        } else {
            if (this.isBusSubscribed) {
                this.store.env.services["bus_service"].deleteChannel(this.busChannel);
                this.isBusSubscribed = false;
            }
        }
        if (!this.self_member_id?.is_pinned && !this.isLocallyPinned) {
            this.channel?.sub_channel_ids.forEach((channel) => (channel.isLocallyPinned = false));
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
