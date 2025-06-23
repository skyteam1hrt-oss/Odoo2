import { xml } from "@odoo/owl";
import { expect, queryAll, test } from "@odoo/hoot";
import { addBuilderOption, setupHTMLBuilder } from "@html_builder/../tests/helpers";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { contains } from "@web/../tests/web_test_helpers";

function setupTestEnv() {
    addBuilderOption(
        class extends BaseOptionComponent {
            static selector = ".test-options-target";
            static template = xml`
            <BuilderInputSelect styleAction="'width'" type="'number'" unit="'px'">
                <t t-foreach="['100px','75px','50px','25px','10px']" t-as="value" t-key="value">
                    <BuilderSelectItem styleActionValue="value" t-out="value"/>
                </t>
            </BuilderInputSelect>`;
        }
    );

    return setupHTMLBuilder(`<div class="test-options-target">Builder Input Select</div>`);
}

test("Click on Input should open/close dropdown", async () => {
    await setupTestEnv();
    await contains(":iframe .test-options-target").click();
    await contains(".we-bg-options-container input").click();
    expect(queryAll(".o_popover div[role='menuitem']")).toHaveLength(5);
    await contains(".we-bg-options-container input").click();
    expect(queryAll(".o_popover div[role='menuitem']")).toHaveCount(0);
});

test("Selecting dropdown value should update input and commit value", async () => {
    const { getEditableContent } = await setupTestEnv();
    await contains(":iframe .test-options-target").click();
    await contains(".we-bg-options-container input").click();
    await contains(".o_popover div[data-style-action-value='50px']").click();
    expect(".we-bg-options-container input").toHaveValue("50");
    const contentEl = getEditableContent();
    expect(contentEl).toHaveInnerHTML(
        `<div class="test-options-target" style="width: 50px;">Builder Input Select</div>`
    );
});

test("Manually inserting value in input should commit the value", async () => {
    const { getEditableContent } = await setupTestEnv();
    await contains(":iframe .test-options-target").click();
    const input = contains(".we-bg-options-container input");
    await input.click();
    await input.fill("30");
    await input.press("Enter");
    const contentEl = getEditableContent();
    expect(contentEl).toHaveInnerHTML(
        `<div class="test-options-target" style="width: 30px;">Builder Input Select</div>`
    );
});
