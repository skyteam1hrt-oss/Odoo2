import { patch } from "@web/core/utils/patch";
import { MediaDialog as HtmlMediaDialog } from "@html_editor/main/media/media_dialog/media_dialog";

patch(HtmlMediaDialog.prototype, {
    extraClassesToAdd() {
        const classes = super.extraClassesToAdd();
        const closestDivEl = this.props.node?.parentElement.closest("div");
        if (closestDivEl?.matches(".s_social_media, .s_share")) {
            for (const element of this.props.node.classList) {
                if (element.match(/fa-\d{1}x/) || element == "small_social_icon") {
                    classes.push(element, "social_media_img");
                }
            }
        }
        return classes;
    },
});
