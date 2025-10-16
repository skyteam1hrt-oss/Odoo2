import { registry } from "@web/core/registry";
import { Base } from "./related_models";
import { formatCurrency } from "@point_of_sale/app/models/utils/currency";
const { DateTime } = luxon;

export class PosPayment extends Base {
    static pythonModel = "pos.payment";

    setup(vals) {
        super.setup(...arguments);
        this.payment_date = DateTime.now();
        this.amount = vals.amount || 0;
        this.ticket = vals.ticket || "";
    }

    get payment_terminal() {
        return this.payment_method_id.payment_terminal;
    }

    get payment_qr() {
        return this.payment_method_id.payment_qr;
    }

    isSelected() {
        return this.pos_order_id?.uiState?.selected_paymentline_uuid === this.uuid;
    }

    setAmount(value) {
        this.pos_order_id.assertEditable();
        this.amount = this.pos_order_id.currency.round(parseFloat(value) || 0);
    }

    getAmount() {
        return this.amount || 0;
    }

    getPaymentStatus() {
        return this.payment_status;
    }

    setPaymentStatus(value) {
        this.payment_status = value;

        // Terminal
        if (this.payment_terminal) {
            if (value === "waiting") {
                this.electronicPaymentInProgress = true;
            } else if (value === "done") {
                this.electronicPaymentInProgress = false;
                this.can_be_reversed =
                    this.payment_terminal?.supports_reversals ||
                    this.payment_qr?.supports_reversals ||
                    false;
            } else if (value === "reversed") {
                this.electronicPaymentInProgress = false;
                this.can_be_reversed = false;
            } else if (value === "retry") {
                this.electronicPaymentInProgress = false;
            }
        }
    }

    isDone() {
        const status = this.getPaymentStatus();
        return status ? status === "done" || status === "reversed" : true;
    }

    setCashierReceipt(value) {
        this.cashier_receipt = value;
    }

    setReceiptInfo(value) {
        this.ticket += value;
    }

    isElectronic() {
        return Boolean(this.getPaymentStatus());
    }

    async pay() {
        // Bank QR Code
        if (this.payment_method_id.payment_method_type === "qr_code") {
            const success = await this.pos.showQR(this);
            return this.handlePaymentResponse(success);
        }

        // Terminal
        if (this.payment_terminal) {
            this.setPaymentStatus("waiting");

            const success = await this.payment_terminal.sendPaymentRequest(this.uuid);
            return this.handlePaymentResponse(success);
        }

        // External QR
        if (this.payment_qr) {
            const success = await this.payment_qr.sendPaymentRequest(this);
            if (this.payment_qr.handle_payment_response_later) {
                if (!success) {
                    this.setPaymentStatus("retry");
                }
                return false;
            }
            return this.handlePaymentResponse(success);
        }

        return false;
    }

    handlePaymentResponse(isPaymentSuccessful) {
        const status = isPaymentSuccessful ? "done" : "retry";
        this.setPaymentStatus(status);
        return isPaymentSuccessful;
    }

    /**
     * @param {object} - refundedPaymentLine
     * Override in dependent modules to update the refund payment line with the refunded payment line
     */
    updateRefundPaymentLine(refundedPaymentLine) {}

    sendQRToCustomerDisplay() {
        if (this.qr_code) {
            this.qrPaymentData = {
                qrCode: this.qr_code,
                name: this.payment_method_id.name,
                amount: formatCurrency(this.getAmount(), this.pos_order_id.currency),
            };
        }
    }

    closeQRCustomerDisplay() {
        this.qrPaymentData = null;
    }
}

registry.category("pos_available_models").add(PosPayment.pythonModel, PosPayment);
