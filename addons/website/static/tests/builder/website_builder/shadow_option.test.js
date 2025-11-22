import { expect, test } from "@odoo/hoot";
import { Deferred } from "@odoo/hoot-dom";
import { contains, defineModels, models, onRpc } from "@web/../tests/web_test_helpers";
import {
    defineWebsiteModels,
    setupWebsiteBuilder,
} from "@website/../tests/builder/website_helpers";

defineWebsiteModels();
test("bootstrap shadow controls in the theme tab of website builder", async () => {
    class WebsiteAssets extends models.Model {
        _name = "website.assets";
        make_scss_customization(location, changes) {
            expect.step(`${location} ${JSON.stringify(changes)}`);
        }
    }
    defineModels([WebsiteAssets]);
    let deferred = new Deferred();
    onRpc("/website/theme_customize_bundle_reload", async (request) => {
        expect.step("asset reload");
        deferred.resolve();
        return "";
    });
    await setupWebsiteBuilder("");

    expect.step("set box-shadow-offset-x");
    await contains("#theme-tab").click();
    await contains("[data-action-param='box-shadow-offset-x'] input").fill("100");
    await deferred;
    expect.verifySteps([
        "set box-shadow-offset-x",
        '/website/static/src/scss/options/user_values.scss {"box-shadow-offset-x":"6.25rem"}',
        "asset reload",
    ]);

    deferred = new Deferred();
    expect.step("set box-shadow-color");
    await contains("div.hb-row-label:contains('Normal')").click();
    await contains("div[data-label='Color'] button.o_we_color_preview").click();
    await contains("div.o_popover button.o_color_button[data-color='#FF0000']").click();
    await deferred;
    expect.verifySteps([
        "set box-shadow-color",
        '/website/static/src/scss/options/user_values.scss {"box-shadow-color":"#FF0000"}',
        "asset reload",
    ]);
});
