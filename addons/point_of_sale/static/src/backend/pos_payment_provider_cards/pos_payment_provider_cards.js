import { registry } from "@web/core/registry";
import { Component, onWillStart, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { standardWidgetProps } from "@web/views/widgets/standard_widget_props";

export class PosPaymentProviderCards extends Component {
    static template = "point_of_sale.PosPaymentProviderCards";
    static components = {};
    static props = {
        ...standardWidgetProps,
        paymentMethodType: { validate: (pmt) => ["terminal", "external_qr"].includes(pmt) },
    };

    setup() {
        super.setup();
        this.orm = useService("orm");
        this.action = useService("action");
        this.state = useState({
            providers: [],
            disabled: false,
        });

        onWillStart(async () => {
            const res = await this.orm.call("pos.payment.method", "get_provider_status", [
                providers[this.props.paymentMethodType].map((p) => p[1]),
            ]);

            this.state.providers = providers[this.props.paymentMethodType]
                .filter((prov) => res.state.some((moduleState) => moduleState.name === prov[1]))
                .map((prov) => {
                    const status = res.state.find((p) => p.name === prov[1]);
                    const use_payment_terminal =
                        this.props.paymentMethodType === "terminal" ? prov[0] : false;
                    const use_payment_qr =
                        this.props.paymentMethodType === "external_qr" ? prov[0] : false;
                    const selection = use_payment_terminal || use_payment_qr;
                    const provider = prov[2];
                    return Object.assign(
                        { selection, use_payment_terminal, use_payment_qr, provider },
                        status
                    );
                });
        });
    }

    get config_ids() {
        return this.props.record.evalContext.context.config_ids;
    }

    async installModule(moduleId) {
        const recordSave = await this.props.record.save();
        if (!recordSave) {
            return;
        }
        this.state.disabled = true;
        await this.orm
            .call("ir.module.module", "button_immediate_install", [moduleId])
            .then((result) => {
                this.state.disabled = false;
                if (result) {
                    window.location.reload();
                }
            })
            .finally(() => {
                this.state.disabled = false;
            });
    }

    async setupProvider(moduleId) {
        const provider = this.state.providers.find((p) => p.id === moduleId);
        if (provider) {
            this.props.record.update({
                use_payment_terminal: provider.use_payment_terminal,
                use_payment_qr: provider.use_payment_qr,
                name: provider.provider,
            });
        }
    }
}

// Selection, module_name, friendly name
const providers = {
    terminal: [
        ["axepta_bnpp", "pos_iot_worldline", "Axepta BNP Paribas"],
        ["ingenico", "pos_iot_ingenico", "Ingenico"],
        ["six_iot", "pos_iot_six", "SIX"],
        ["adyen", "pos_adyen", "Adyen"],
        ["mercado_pago", "pos_mercado_pago", "Mercado Pago"],
        ["razorpay", "pos_razorpay", "Razorpay"],
        ["stripe", "pos_stripe", "Stripe"],
        ["viva_com", "pos_viva_com", "Viva.com"],
        ["worldline", "pos_iot_worldline", "Worldline"],
        ["tyro", "pos_tyro", "Tyro"],
        ["pine_labs", "pos_pine_labs", "Pine Labs"],
        ["qfpay", "pos_qfpay", "QFPay"],
    ],
    external_qr: [["payconiq", "pos_payconiq", "Payconiq"]],
};

export const PosPaymentProviderCardsParams = {
    component: PosPaymentProviderCards,
    extractProps: ({ options }) => ({ paymentMethodType: options.payment_method_type }),
};

registry.category("view_widgets").add("pos_payment_provider_cards", PosPaymentProviderCardsParams);
