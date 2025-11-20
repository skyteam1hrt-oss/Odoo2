import { _t } from "@web/core/l10n/translation";
import { rpc } from "@web/core/network/rpc";
import { registry } from "@web/core/registry";
import { CheckBox } from "@web/core/checkbox/checkbox";
import { useService, useBus } from "@web/core/utils/hooks";
import { Component, xml, useState } from "@odoo/owl";
import { OptimizeSEODialog } from "@website/components/dialog/seo";

const websiteSystrayRegistry = registry.category("website_systray");

/**
 * Checks SEO data and notifies if either the page title or description is not
 * set.
 *
 * @param {Object} seo_data - The SEO data to check.
 * @param {Component} OptimizeSEODialog - Dialog to be displayed
 * @param {Object} services - Services object which will be used to display
 * notifications and dialog.
 */
export function checkAndNotifySEO(seo_data, OptimizeSEODialog, services) {
    if (seo_data) {
        let message;
        if (!seo_data.website_meta_title) {
            message = _t("Page title not set.");
        } else if (!seo_data.website_meta_description) {
            message = _t("Page description not set.");
        }
        if (message) {
            const closeNotification = services.notification.add(message, {
                type: "warning",
                sticky: false,
                buttons: [
                    {
                        name: _t("Optimize SEO"),
                        onClick: () => {
                            services.dialog.add(OptimizeSEODialog);
                            closeNotification();
                        },
                    },
                ],
            });
        }
    }
}

export class PublishSystrayItem extends Component {
    static template = xml`
        <div t-on-click="publishContent" class="o_menu_systray_item o_website_publish_container d-flex ms-auto" t-att-data-processing="state.processing and 1">
            <a href="#" class="o_nav_entry d-flex align-items-center mx-1" data-hotkey="p">
                <span class="d-none d-md-block mx-0 pe-1" t-esc="this.label"/>
                <CheckBox value="state.published" className="'form-switch d-flex justify-content-center m-0 pe-none'"/>
            </a>
        </div>`;
    static components = {
        CheckBox,
    };
    static props = {};

    setup() {
        this.website = useService("website");
        this.orm = useService("orm");
        this.dialogService = useService("dialog");
        this.notificationService = useService("notification");

        this.state = useState({
            published: this.website.currentWebsite.metadata.isPublished,
            processing: false,
        });

        // TODO: website service should share a reactive
        useBus(
            websiteSystrayRegistry,
            "CONTENT-UPDATED",
            () => (this.state.published = this.website.currentWebsite.metadata.isPublished)
        );
    }

    get label() {
        return this.state.published ? _t("Published") : _t("Unpublished");
    }

    async publishContent() {
        if (this.state.processing) {
            return;
        }
        this.state.processing = true;
        this.state.published = !this.state.published;
        const {
            metadata: { mainObject },
        } = this.website.currentWebsite;
        return this.orm.call(mainObject.model, "website_publish_button", [[mainObject.id]]).then(
            async (published) => {
                this.state.published = published;
                if (published && this.website.currentWebsite.metadata.canOptimizeSeo) {
                    const seo_data = await rpc("/website/get_seo_data", {
                        res_id: mainObject.id,
                        res_model: mainObject.model,
                    });
                    checkAndNotifySEO(seo_data, OptimizeSEODialog, {
                        notification: this.notificationService,
                        dialog: this.dialogService,
                    });
                }
                this.state.processing = false;
                return published;
            },
            (err) => {
                this.state.published = !this.state.published;
                this.state.processing = false;
                throw err;
            }
        );
    }
}
