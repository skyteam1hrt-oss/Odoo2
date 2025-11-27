import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";
import { BuilderAction } from "@html_builder/core/builder_action";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { BEGIN } from "@html_builder/utils/option_sequence";
import { withSequence } from "@html_editor/utils/resource";
import { useState } from "@odoo/owl";

export class NumberValidationAlert extends BaseOptionComponent {
    static template = "website.NumberValidationAlert";
    static dependencies = ["whatsappOption"];
}

export class WhatsappOption extends BaseOptionComponent {
    static template = "website.WhatsappOption";
    static selector = ".s_whatsapp";
    static components = { NumberValidationAlert };
    setup() {
        super.setup();
        this.state = useState({
            whatsappNumber: this.env.getEditingElement().dataset.whatsappNumber,
        });
    }
}

class WhatsappOptionPlugin extends Plugin {
    static id = "whatsappOption";
    static dependencies = ["history"];
    resources = {
        builder_options: [withSequence(BEGIN, WhatsappOption)],
        builder_actions: {
            AgentNameAction,
            AgentDescriptionAction,
            DefaultMessageAction,
            ReplaceAvatarAction,
            MoveSnippetAction,
        },
        clean_for_save_handlers: this.cleanForSave.bind(this),
    };
    cleanForSave({ root }) {
        root.querySelector(".s_whatsapp_container .chatbox")?.classList.add("d-none");
    }
}

export class AgentNameAction extends BuilderAction {
    static id = "agentName";
    static dependencies = ["whatsappOption"];
    apply({ editingElement, value }) {
        editingElement.querySelector(".agent-name").textContent = value;
    }
}

export class AgentDescriptionAction extends BuilderAction {
    static id = "agentDescription";
    static dependencies = ["whatsappOption"];
    apply({ editingElement, value }) {
        editingElement.querySelector(".agent-description").textContent = value;
    }
}

export class DefaultMessageAction extends BuilderAction {
    static id = "defaultMessage";
    static dependencies = ["whatsappOption"];
    apply({ editingElement, value }) {
        editingElement.querySelector(".agent-msg").textContent = value;
    }
}

export class ReplaceAvatarAction extends BuilderAction {
    static id = "replaceAvatar";
    static dependencies = ["media"];
    async apply({ editingElement }) {
        // Only show images and icons tabs.
        const result = await this.dependencies.media.openMediaDialog({
            visibleTabs: ["IMAGES", "ICONS"],
            node: editingElement,
        });

        if (result && result.src) {
            editingElement.src = result.src;
        }
    }
}

export class MoveSnippetAction extends BuilderAction {
    static id = "moveSnippet";
    isApplied({ editingElement, value }) {
        return editingElement.closest("#o_shared_blocks")
            ? value === "allPages"
            : value === "currentPage";
    }
    apply({ editingElement, value }) {
        const selector =
            value === "allPages" ? "#o_shared_blocks" : "main .oe_structure.o_editable";
        const whereEl = this.editable.querySelector(selector);
        const whatsappEl = editingElement.closest(".s_whatsapp");
        whereEl.insertAdjacentElement("afterbegin", whatsappEl);
    }
}

registry.category("website-plugins").add(WhatsappOptionPlugin.id, WhatsappOptionPlugin);
