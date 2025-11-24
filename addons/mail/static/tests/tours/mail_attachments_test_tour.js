/* @odoo-module */

import { registry } from "@web/core/registry";
import { contains, createFile, dragenterFiles, dropFiles, inputFiles } from "@web/../tests/utils";

registry.category("web_tour.tours").add("mail_attachments_read", {
    test: true,
    steps: () => [
        {
            content: "Wait for the chatter to be fully loaded",
            trigger: ".o-mail-Chatter",
            async run() {
                console.log("Checking that attachments can be added...");
                await contains(".o-mail-Message", { count: 1 });
            },
        },
        {
            content: "Try to upload an attachment using the paperclip",
            trigger: ".o-mail-Chatter-attachFiles",
            async run() {
                const files = [await createFile({ content: "hello world", name: "file.txt", contentType: "text/plain" })];
                await inputFiles(".o_input_file", files);
            },
        },
        {
            content: "Wait for the attachment to be uploaded",
            trigger: ".o-mail-AttachmentCard:not(.o-isUploading)",
            isCheck: true,

        },
        {
            content: "Check that the Attach files button is not disabled",
            trigger: ".o-mail-AttachmentBox button:has(i.fa-plus-square):not([disabled])",
            async run() {
                const files = [await createFile({ content: "another file", name: "file2.txt", contentType: "text/plain" })];
                await inputFiles(".o-mail-AttachmentBox .o_input_file", files);
            }
        },
        {
            content: "Try to upload an attachment using drag and drop",
            trigger: ".o-mail-AttachmentCard:not(.o-isUploading)",
            async run() {
                const files = [await createFile({ content: "hi there", name: "file3.txt", contentType: "text/plain" })];
                await dragenterFiles(".o-mail-Chatter-content", files);
                await dropFiles(".o-mail-Dropzone", files);
            },
        },
        {
            content: "Wait for the last attachment to be uploaded",
            trigger: ".o-mail-AttachmentCard:not(.o-isUploading)",
            isCheck: true,
        }
    ],
});

registry.category("web_tour.tours").add("mail_attachments_write_with_attachments", {
    test: true,
    steps: () => [
        {
            content: "Wait for the chatter to be fully loaded",
            trigger: ".o-mail-Chatter",
            async run() {
                await contains(".o-mail-Message", { count: 1 });
            },
        },
        {
            content: "Open the attachment list",
            trigger: ".o-mail-Chatter-attachFiles",
            run: "click",
        },
        {
            content: "Check that the Attach files button is disabled",
            trigger: ".o-mail-AttachmentBox button:has(i.fa-plus-square)[disabled]",
            isCheck: true,
        },
        {
            content: "Check that the drag and drop zone is not present",
            trigger: ".o-mail-Chatter-content",
            async run() {
                const files = [await createFile({ content: "I'm losing ideas", name: "file4.txt", contentType: "text/plain" })];
                await dragenterFiles(".o-mail-Chatter-content", files);
                if (document.querySelector(".o-mail-Dropzone")) {
                    console.error("Dropzone should not be present when attachments are not allowed.");
                }
            },
        },
    ],
});

registry.category("web_tour.tours").add("mail_attachments_write_without_attachments", {
    test: true,
    steps: () => [
        {
            content: "Wait for the chatter to be fully loaded",
            trigger: ".o-mail-Chatter",
            async run() {
                await contains(".o-mail-Message", { count: 1 });
            },
        },
        {
            content: "Check that the Attach files button is disabled",
            trigger: ".o-mail-Chatter-attachFiles:disabled",
            isCheck: true,
        },
        {
            content: "Check that the drag and drop zone is not present",
            trigger: ".o-mail-Chatter-content",
            async run() {
                const files = [await createFile({ content: "what's left ?", name: "file5.txt", contentType: "text/plain" })];
                await dragenterFiles(".o-mail-Chatter-content", files);
                if (document.querySelector(".o-mail-Dropzone")) {
                    console.error("Dropzone should not be present when attachments are not allowed.");
                }
            }
        },
    ],
});
