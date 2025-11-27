import { LeadGenerationDropdown } from "../../components/lead_generation_dropdown/lead_generation_dropdown";
import { crmKanbanView } from "@crm/views/crm_kanban/crm_kanban_view";

crmKanbanView.Controller.components = {
    ...crmKanbanView.Controller.components, LeadGenerationDropdown
}
