import { Component } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { standardWidgetProps } from "@web/views/widgets/standard_widget_props";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
const EPSON_ERRORS = {
    DeviceNotFound: _t(
        "Check the printer configuration for the 'Device ID' setting.\nIt should be set to: 'local_printer'"
    ),
    EPTR_AUTOMATICAL: _t(
        "Continuous printing of high-density printing caused a printing error. Please retry later"
    ),
    EPTR_COVER_OPEN: _t("Printer cover is open, please close it before printing"),
    EPTR_CUTTER: _t("The cutter has a foreign matter, please check the cutter mechanism"),
    EPTR_MECHANICAL: _t("Mechanical error, please check the printer"),
    EPTR_REC_EMPTY: _t("The paper is empty, please load paper into the printer"),
    EPTR_UNRECOVERABLE: _t("Low voltage unrecoverable error occured, please check the printer"),
    EX_BADPORT: _t("The device is not connected, please check the printer power / connection"),
    EX_TIMEOUT: _t("Timeout occured, please try again"),
};

export class TestEPos extends Component {
    static template = `point_of_sale.TestEPosButton`;
    static props = {
        ...standardWidgetProps,
    };

    setup() {
        super.setup();
        this.notification = useService("notification");
        this.orm = useService("orm");
    }

    _getReceipt(printerName) {
        return `
        <s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
            <s:Body>
                <epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
                    <feed line="1" />
                    <text align="center">Test print for ${printerName}&#10;</text>
                    <feed line="3" />
                    <cut type="feed" />
                </epos-print>
            </s:Body>
        </s:Envelope>`;
    }

    async _testSinglePrinter(printerId) {
        const result = await this.orm.read(
            "pos.printer",
            [printerId],
            ["epson_printer_ip", "name", "printer_type", "iot_device_id"]
        );
        const printer = result[0];
        const printer_ip = printer?.epson_printer_ip;
        const printer_name = printer?.name || "Unknown Printer";

        // IoT device
        if (printer.printer_type == "iot") {
            return this._printTo(printer);
        }

        if (!printer_ip) {
            this.notification.add(_t("No valid printer IP set on this printer."), {
                type: "danger",
            });
            return;
        }

        await this._printTo(printer_ip, printer_name);
    }

    async _testAllPrinters() {
        const configId = this.props.record.resId;
        const configData = await this.orm.read("pos.config", [configId], ["printer_ids"]);

        const printerIds = configData[0].printer_ids;

        const printers = await this.orm.read("pos.printer", printerIds, [
            "epson_printer_ip",
            "name",
            "type",
            "printer_type",
            "iot_device_id",
        ]);

        if (!printers.length) {
            this.notification.add(_t("No receipt printers configured for this POS."), {
                type: "warning",
            });
            return;
        }

        for (const p of printers.filter((p) => p.type === "receipt")) {
            if (p.printer_type == "iot") {
                await this._printTo(p);
            } else if (p.epson_printer_ip && p.type === "receipt") {
                await this._printTo(p.epson_printer_ip, p.name);
            }
        }
    }

    async _printTo(printer_ip, printer_name) {
        try {
            const url = window.location.protocol + "//" + printer_ip;
            const address = url + "/cgi-bin/epos/service.cgi?devid=local_printer";

            const result = await fetch(address, {
                method: "POST",
                body: this._getReceipt(printer_name),
                signal: AbortSignal.timeout(15000),
            });
            const body = await result.text();
            const parser = new DOMParser();
            const parsedBody = parser.parseFromString(body, "application/xml");
            const response = parsedBody.querySelector("response");
            const success = response.getAttribute("success") === "true";
            const errorCode = response.getAttribute("code");

            if (!success || errorCode !== "") {
                const errorMessage =
                    EPSON_ERRORS[errorCode] ||
                    _t("Failed to print a test receipt. Check your printer.");
                this.notification.add(`${printer_name} (${printer_ip}): ${errorMessage}`, {
                    type: "warning",
                });
            }
        } catch {
            this.notification.add(
                `${printer_name} (${printer_ip}): ${_t("Cannot reach the printer.")}`,
                { type: "danger" }
            );
        }
    }

    async onClick() {
        const model = this.props.record.resModel;
        const id = this.props.record.resId;

        if (model === "pos.printer") {
            await this._testSinglePrinter(id);
        } else if (model === "pos.config") {
            await this._testAllPrinters();
        }
    }
}

export const TestEPosWidget = {
    component: TestEPos,
};
registry.category("view_widgets").add("point_of_sale_test_epos", TestEPosWidget);
