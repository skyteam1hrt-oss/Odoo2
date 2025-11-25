import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";

export class BootstrapPlugin extends Plugin {
    static id = "bootstrapPlugin";

    // convert all containers with rows to tables
    // convert rows to tr
    // normalize col usage in rows
    // convert cols to td
    // if all children of a td are tables, create one
    // table to wrap them all, each table in a td in a tr (why?)
}

registry.category("mail-html-conversion-plugins").add(BootstrapPlugin.id, BootstrapPlugin);
