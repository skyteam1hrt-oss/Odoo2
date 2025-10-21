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

    get payment_interface() {
        return this.payment_method_id.payment_interface;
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

        // can_be_reversed
        if (value === "done") {
            this.can_be_reversed = this.payment_interface?.supports_reversals || false;
        } else if (value === "reversed") {
            this.can_be_reversed = false;
        }

        // electronicPaymentInProgress
        if (this.payment_terminal) {
            if (["waiting", "reversing"].includes(value)) {
                this.electronicPaymentInProgress = true;
            } else if (["done", "reversed", "retry"].includes(value)) {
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

    // ----- Payment Request -----
    async pay() {
        if (this.payment_method_id.payment_method_type === "qr_code") {
            const success = await this.pos.showQR(this);
            return this.handlePaymentResponse(success);
        }

        if (this.payment_terminal) {
            this.setPaymentStatus("waiting");
        }
        const success = await this.payment_interface.sendPaymentRequest(this.uuid);
        return this.payment_interface.handle_payment_response_later
            ? this.handlePaymentResponseLater(success)
            : this.handlePaymentResponse(success);
    }

    handlePaymentResponse(isPaymentSuccessful) {
        const status = isPaymentSuccessful ? "done" : "retry";
        this.setPaymentStatus(status);
        return isPaymentSuccessful;
    }

    handlePaymentResponseLater(isPaymentSuccessful) {
        if (!isPaymentSuccessful) {
            this.setPaymentStatus("retry");
        }
        return false;
    }

    // ----- Payment Cancel -----
    async cancelPayment(order) {
        if (this.payment_terminal) {
            this.setPaymentStatus("waitingCancel");
        }
        const isCancelSuccessful = await this.payment_interface.sendPaymentCancel(order, this.uuid);
        return this.payment_interface.handle_cancel_response_later
            ? this.handlePaymentCancelResponseLater(isCancelSuccessful)
            : this.handlePaymentCancelResponse(isCancelSuccessful);
    }

    handlePaymentCancelResponse(isCancelSuccessful) {
        if (isCancelSuccessful) {
            this.setPaymentStatus("retry");
        } else if (this.payment_terminal) {
            this.setPaymentStatus("waitingCard");
        }

        return isCancelSuccessful;
    }

    handlePaymentCancelResponseLater(isCancelSuccessful) {
        return false;
    }

    // ----- Payment Reversal -----
    async reversePayment() {
        if (this.payment_terminal) {
            this.setPaymentStatus("reversing");
        }
        const isReversalSuccessful = await this.payment_interface.sendPaymentReversal(this.uuid);
        return this.payment_interface.handle_payment_reversal_response_later
            ? this.handlePaymentReversalResponseLater(isReversalSuccessful)
            : this.handlePaymentReversalResponse(isReversalSuccessful);
    }

    handlePaymentReversalResponse(isReversalSuccessful) {
        if (isReversalSuccessful) {
            this.setAmount(0);
            this.setPaymentStatus("reversed");
        } else {
            this.setPaymentStatus("done");
            this.can_be_reversed = false;
        }

        return isReversalSuccessful;
    }

    handlePaymentReversalResponseLater(isReversalSuccessful) {
        return false;
    }

    /**
     * @param {object} - refundedPaymentLine
     * Override in dependent modules to update the refund payment line with the refunded payment line
     */
    updateRefundPaymentLine(refundedPaymentLine) {}

    sendQRToCustomerDisplay(qrCode) {
        if (qrCode) {
            this.qrPaymentData = {
                qrCode: qrCode,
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
