import { TipScreen } from "@point_of_sale/app/screens/tip_screen/tip_screen";
import { patch } from "@web/core/utils/patch";

patch(TipScreen.prototype, {
    closeTipScreen() {
        if (!this.pos.config.module_pos_restaurant) {
            return super.closeTipScreen(...arguments);
        }
        this.pos.navigate("FloorScreen");
    },
});
