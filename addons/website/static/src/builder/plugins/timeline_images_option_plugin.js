import { BaseOptionComponent } from "@html_builder/core/utils";
import { BEGIN, SNIPPET_SPECIFIC, SNIPPET_SPECIFIC_END } from "@html_builder/utils/option_sequence";
import { Plugin } from "@html_editor/plugin";
import { withSequence } from "@html_editor/utils/resource";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";

function isTimelineImagesColumn(el) {
    return el.matches(".s_timeline_images_content .row > div");
}

export class TimelineImagesOption extends BaseOptionComponent {
    static template = "website.TimelineImagesOption";
    static selector = ".s_timeline_images";
}

export class DotLinesColorOption extends BaseOptionComponent {
    static template = "website.DotLinesColorOption";
    static selector = ".s_timeline_images";
}

export class DotColorOption extends BaseOptionComponent {
    static template = "website.DotColorOption";
    static selector = ".s_timeline_images .s_timeline_images_row";
}

class TimelineImagesOptionPlugin extends Plugin {
    static id = "timelineImagesOption";
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        remove_disabled_reason_providers: ({ el, reasons }) => {
            if (this.isLastTimelineImageItem(el)) {
                reasons.push(_t("You can't remove the last item."));
            }
        },
        on_will_remove_handlers: this.onWillRemove.bind(this),
        on_removed_handlers: this.onRemoved.bind(this),
        builder_options: [
            withSequence(BEGIN, TimelineImagesOption),
            withSequence(SNIPPET_SPECIFIC_END, DotLinesColorOption),
            withSequence(SNIPPET_SPECIFIC, DotColorOption),
        ],
        dropzone_selector: {
            selector: ".s_timeline_images_row",
            dropNear: ".s_timeline_images_row",
        },
        is_movable_selector: { selector: ".s_timeline_images_row", direction: "vertical" },
    };

    onWillRemove(toRemoveEl) {
        if (isTimelineImagesColumn(toRemoveEl)) {
            const parentContentEl = toRemoveEl.closest(".s_timeline_images_content");
            if (
                parentContentEl &&
                parentContentEl.querySelectorAll(".s_timeline_images_content .row > div").length ===
                    1
            ) {
                this.removableRow = parentContentEl.closest(".s_timeline_images_row");
            }
        }
    }

    onRemoved() {
        this.removableRow?.remove();
        delete this.removableRow;
    }

    isLastTimelineImageItem(el) {
        const timelineEl = el.closest(".s_timeline_images");
        if (timelineEl) {
            // Check if it's the last row
            if (el.classList.contains("s_timeline_images_row")) {
                return timelineEl.querySelectorAll(".s_timeline_images_row").length === 1;
            }

            // Check if it is the last column
            if (isTimelineImagesColumn(el)) {
                return (
                    timelineEl.querySelectorAll(".s_timeline_images_content .row > div").length ===
                    1
                );
            }
        }
        return false;
    }
}

registry.category("website-plugins").add(TimelineImagesOptionPlugin.id, TimelineImagesOptionPlugin);
