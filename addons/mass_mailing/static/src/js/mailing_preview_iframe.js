import { registry } from "@web/core/registry";
import { onMounted, useEffect } from "@odoo/owl";

import { IframeWrapperField } from "@web/views/fields/iframe_wrapper/iframe_wrapper_field";

export class MailingPreviewIframe extends IframeWrapperField {
    static template = "mass_mailing.MailingPreviewIframe";

    setup() {
        super.setup();
        onMounted(() => {
            const links = this.iframeRef.el.contentDocument.body.querySelectorAll("a");
            for (const link of links) {
                link.style.pointerEvents = "none";
            }
        });

        useEffect(
            () => {
                this.updateIframeSize();
            },
            () => [this.props.record.data.is_mobile]
        );
    }

    updateIframeSize() {
        const iframe = this.iframeRef.el;
        if (this.isMobile) {
            iframe.style.width = "367px";
            iframe.style.height = "668px";
            iframe.style.transform = "";
        } else {
            const desktopWidth = 1200;
            const containerWidth = document.querySelector(".modal-body").getBoundingClientRect().width;
            const scale = containerWidth / desktopWidth;
            iframe.style.width = `${desktopWidth}px`;
            iframe.style.transform = `scale(${scale})`;
            iframe.style.transformOrigin = "top left";
            iframe.style.height = "100vh";
        }
    }

    get isMobile() {
        return this.props.record.data.is_mobile || this.env.isSmall;
    }
}

export const mailingPreviewIframe = {
    component: MailingPreviewIframe,
    supportedTypes: ["html"],
};

registry.category("fields").add("mailing_preview_iframe", mailingPreviewIframe);
