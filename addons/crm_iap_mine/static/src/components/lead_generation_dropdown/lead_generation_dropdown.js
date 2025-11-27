import { Component, useState } from "@odoo/owl";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { useDropdownState } from "@web/core/dropdown/dropdown_hooks";
import { useService } from "@web/core/utils/hooks";
import { useHotkey } from "@web/core/hotkeys/hotkey_hook";
import { sprintf } from "@web/core/utils/strings";
import { _t } from "@web/core/l10n/translation";
import { InstallModuleDialog } from "../install_module_dialog/install_module_dialog";
import { user } from "@web/core/user";

export const MODULE_STATUS = {
    NOT_INSTALLED: "NOT_INSTALLED",
    INSTALLING: "INSTALLING",
    FAILED_TO_INSTALL: "FAILED_TO_INSTALL",
    INSTALLED: "INSTALLED",
};

export class LeadGenerationDropdown extends Component {
    static template = 'crm_iap_mine.lead_generation_dropdown'
    static props = {}
    static components = { Dropdown, DropdownItem }

    setup() {
        this.orm = useService("orm");
        this.dialogs = useService("dialog");
        this.action = useService("action");
        this.newContentText = {
            failed: _t('Failed to install "%s"'),
            installInProgress: _t("The installation of an App is already in progress."),
            installNeeded: _t('Do you want to install the "%s" App?'),
            installPleaseWait: _t('Installing "%s"'),
            reloadNeeded: _t('App installed. Please reload the page to use it.')
        };

        this.state = useState({
            dropdownContentElements: [
                {
                    moduleName: "CRM",
                    moduleXmlId: "base.module_crm",
                    title: _t("Lead Sourcing"),
                    description: _t("Search in our directory of 300.000+ companies"),
                    icon: "/crm_iap_mine/static/img/lead_sourcing.png",
                    status: MODULE_STATUS.INSTALLED,
                    model: 'crm.iap.lead.mining.request',
                    onClick: () => this.openLeadGenerationForm()
                },
                {
                    moduleName: "mass_mailing",
                    moduleXmlId: "base.module_mass_mailing",
                    title: _t("Email Marketing"),
                    description: _t("Send an email and create leads from replies"),
                    icon: "/crm_iap_mine/static/img/mail.png",
                    status: MODULE_STATUS.NOT_INSTALLED,
                    hasAccess: user.isAdmin,
                },
                {
                    moduleName: "survey",
                    moduleXmlId: "base.module_survey",
                    title: _t("Send a Survey"),
                    description: _t("Turn specific survey answers into leads"),
                    icon: "/crm_iap_mine/static/img/survey.png",
                    status: MODULE_STATUS.NOT_INSTALLED,
                    hasAccess: user.isAdmin,
                },
                {
                    moduleName: "website",
                    moduleXmlId: "base.module_website",
                    title: _t("Create a landing page"),
                    description: _t("Turn visitors into leads"),
                    icon: "/crm_iap_mine/static/img/website.png",
                    status: MODULE_STATUS.NOT_INSTALLED,
                    hasAccess: user.isAdmin,
                },
                {
                    moduleName: "Mail Plugins",
                    moduleXmlId: "not_a_module",
                    title: _t("Mail plugins"),
                    description: _t("Generate leads from any email you get"),
                    icon: "/crm_iap_mine/static/img/mail_plugins.png",
                    status: MODULE_STATUS.INSTALLED,
                    hasAccess: true,
                    onClick: () => this.redirectToMailDocs()
                },
            ],
        })
        this.dropdown = useDropdownState();
        useHotkey("escape", () => this.dropdown.close(), {
            isAvailable: () => this.dropdown.isOpen,
        });
    }

    swapDescription(element) {
        if (element.status !== MODULE_STATUS.NOT_INSTALLED) {
            return;
        }
        if (!element.swappedDescription) {
            element.swappedDescription = true;
        }
    }

    resetDescription(element) {
        element.swappedDescription = false;
    }

    async toggleDropdown() {
        for (const dropdownContentElement in this.state.dropdownContentElements) {
            this.resetDescription(this.state.dropdownContentElements[dropdownContentElement])
        }
        if (this.dropdownWasAlreadyOpened) {
            this.dropdown.isOpen = !this.dropdown.isOpen;
            return;
        }
        this.dropdownWasAlreadyOpened = true;

        const proms = [];
        proms.push((async () => {
            this.canInstall = user.isAdmin;
            if (this.canInstall) {
                const moduleNames = this.state.dropdownContentElements
                    .filter(({status}) => status === MODULE_STATUS.NOT_INSTALLED)
                    .map(({ moduleName }) => moduleName);
                this.modulesInfo = {};
                for (const record of await this.orm.cache()
                    .searchRead("ir.module.module",
                        [["name", "in", moduleNames]],
                        ["id", "name", "shortdesc"])) {
                    this.modulesInfo[record.name] = { id: record.id, name: record.shortdesc };
                }
            }
        })());

        proms.push(
            (async () => {
                const modelsToCheck = [];
                const elementsToUpdate = {};
                for (const element of this.state.dropdownContentElements) {
                    if (element.model) {
                        modelsToCheck.push(element.model);
                        elementsToUpdate[element.model] = element;
                    }
                }
                if (!modelsToCheck.length) {
                    return;
                }
                const accesses = await Promise.all(
                    modelsToCheck.map(async (model) => [
                        model,
                        await user.checkAccessRight(model, "create"),
                    ])
                );
                for (const [model, access] of accesses) {
                    elementsToUpdate[model].hasAccess = access;
                }
            })()
        );

        await Promise.all(proms);
        this.dropdown.open();
    }

    get sortedDropdownContentElements() {
        const installed = this.state.dropdownContentElements
            .filter(({ status, hasAccess }) => status !== MODULE_STATUS.NOT_INSTALLED && hasAccess)
            .concat(this.state.dropdownContentElements.filter(
                ({ status, hasAccess }) => status !== MODULE_STATUS.NOT_INSTALLED && !hasAccess)
            )
        if (user.isAdmin) {
            return installed.concat(
                this.state.dropdownContentElements.filter(
                    ({ status }) => status === MODULE_STATUS.NOT_INSTALLED
                )
            )
        }
        return installed
    }

    onClickAction(element) {
        if (!element.hasAccess)
            return

        if (element.status === MODULE_STATUS.INSTALLED)
            return element.onClick();

        if (!this.modulesInfo[element.moduleName])
            return

        const { id, name } = this.modulesInfo[element.moduleName];
        const dialogProps = {
            title: element.title,
            installationText: sprintf(this.newContentText.installNeeded, name),
            installModule: async () => {
                // Update the NewContentElement with installing icon and text.
                this.setElementLoading(element, name);
                try {
                    await this.orm.silent.call("ir.module.module", "button_immediate_install", [id]);
                    location.reload();
                } catch (error) {
                    // Update the NewContentElement with failure icon and text.
                    this.setElementError(element, name)
                    console.error(error);
                }
            },
        };
        this.dialogs.add(InstallModuleDialog, dialogProps);
    }

    setElementLoading(element, name) {
        this.state.dropdownContentElements = this.state.dropdownContentElements.map((el) => {
            if (el.moduleXmlId === element.moduleXmlId) {
                    el.status = MODULE_STATUS.INSTALLING;
                    el.title = sprintf(this.newContentText.installPleaseWait, name);
                }
            return el;
        });
    }

    setElementError(element, name) {
        this.state.dropdownContentElements = this.state.dropdownContentElements.map((el) => {
            if (el.moduleXmlId === element.moduleXmlId) {
                el.status = MODULE_STATUS.FAILED_TO_INSTALL;
                el.title = sprintf(this.newContentText.failed, name);
            }
            return el;
        });
    }

    /*** Button Actions ***/
    async openLeadGenerationForm() {
        const action = await this.orm.call(
             'crm.lead',
             'action_generate_leads',
             [],
        );
        await this.action.doAction(action);
    }

    redirectToMailDocs() {
        this.action.doAction({
            "type": "ir.actions.act_url",
            "url": "https://www.odoo.com/documentation/19.0/applications/general/integrations/mail_plugins.html",
            "target": "new",
        })
    }
}
