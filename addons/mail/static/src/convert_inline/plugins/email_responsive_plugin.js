import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";

export class ResponsivePlugin extends Plugin {
    static id = "ResponsivePlugin";

    // handle main container to table to center elements
}

registry.category("mail-html-conversion-plugins").add(ResponsivePlugin.id, ResponsivePlugin);
