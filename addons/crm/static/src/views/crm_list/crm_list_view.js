import { registry } from "@web/core/registry";
import { listView } from "@web/views/list/list_view";

export const crmListView = {
    ...listView,
    Controller: class extends listView.Controller {
        static template = 'crm.ListView';
    },
    buttonTemplate: 'crm.List.Buttons',
}

registry.category('views').add('crm_list', crmListView);