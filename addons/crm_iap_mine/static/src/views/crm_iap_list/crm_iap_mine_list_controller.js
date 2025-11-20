import { LeadGenerationDropdown } from "../../components/lead_generation_dropdown/lead_generation_dropdown";
import { crmListView } from "@crm/views/crm_list/crm_list_view";

crmListView.Controller.components = {
    ...crmListView.Controller.components, LeadGenerationDropdown
}
