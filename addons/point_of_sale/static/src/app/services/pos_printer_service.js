import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { RetryPrintPopup } from "@point_of_sale/app/components/popups/retry_print_popup/retry_print_popup";
import { SelectDefaultPrinterPopup } from "@point_of_sale/app/components/popups/select_default_printer_popup/select_default_printer_popup";
import { PrinterService } from "@point_of_sale/app/services/printer_service";
import { AlertDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { logPosMessage } from "../utils/pretty_console_log";
import { makeAwaitable } from "@point_of_sale/app/utils/make_awaitable_dialog";

export const posPrinterService = {
    dependencies: ["hardware_proxy", "dialog", "renderer"],
    start(env, { hardware_proxy, dialog, renderer }) {
        return new PosPrinterService(env, { hardware_proxy, dialog, renderer });
    },
};
export class PosPrinterService extends PrinterService {
    constructor(...args) {
        super(...args);
        this.setup(...args);
    }
    async setup(env, { hardware_proxy, dialog, renderer, pos }) {
        super.setup(...arguments);
        this.renderer = renderer;
        this.hardware_proxy = hardware_proxy;
        this.dialog = dialog;
        this.device = hardware_proxy.printer;
        this.pos = env.services.pos;

        // Wait until env.services.pos is available
        while (!env.services.pos) {
            await new Promise((resolve) => setTimeout(resolve, 0));
        }

        this.pos = env.services.pos;
        this.config = this.pos.config;
    }
    async print() {
        this.setPrinter(this.hardware_proxy.printer);
        return super.print(...arguments);
    }
    printWeb() {
        try {
            return super.printWeb(...arguments);
        } catch {
            this.dialog.add(AlertDialog, {
                title: _t("Printing is not supported on some browsers"),
                body: _t("It is possible to print your tickets by making use of an IoT Box."),
            });
            return false;
        }
    }
    async printHtml() {
        this._lastPrintArgs = arguments;
        this.setPrinter(this.hardware_proxy.printer);
        try {
            return await super.printHtml(...arguments);
        } catch (error) {
            if (error.body === undefined) {
                logPosMessage(
                    "PosPrinterService",
                    "printHtml",
                    "An unknown error occured in printHtml",
                    false,
                    [error]
                );
            }

            this.dialog.closeAll();
            this.dialog.add(RetryPrintPopup, {
                title: error.title,
                message: error.body,
                canRetry: error.canRetry,
                retry: () => {
                    this.printHtml(...arguments);
                },
                download: () => {
                    this.printWeb(...arguments);
                },
                tryOnOtherPrinter: this.hasOtherPrinters(),
                onTryOtherPrinter: () => this.tryOnOtherPrinter(),
            });
        }
    }
    hasOtherPrinters() {
        return (this.config.printer_ids || []).some((p) => p.type === "receipt");
    }
    async tryOnOtherPrinter() {
        const printers = (this.config.printer_ids || []).filter((p) => p.type === "receipt");

        const savedPrinter = this.hardware_proxy.printer;

        const data = await makeAwaitable(this.dialog, SelectDefaultPrinterPopup, {
            receipt_printers: printers,
        });
        if (!data) {
            return;
        }

        const relPrinter = this.pos.models["pos.printer"].get(data.printerId);
        if (relPrinter) {
            this.hardware_proxy.printer = this.pos.createPrinter(relPrinter);
            try {
                await this.printHtml(...this._lastPrintArgs);
            } finally {
                this.hardware_proxy.printer = savedPrinter;
            }
        }
    }
}

registry.category("services").add("printer", posPrinterService);
