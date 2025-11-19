import { setupHTMLBuilder } from "@html_builder/../tests/helpers";
import { expect, test, describe, animationFrame } from "@odoo/hoot";
import { click, manuallyDispatchProgrammaticEvent, queryOne } from "@odoo/hoot-dom";
import { pasteText } from "@html_editor/../tests/_helpers/user_actions";
import { nodeSize } from "@html_editor/utils/position";

describe.current.tags("desktop");

test("should not allow edition of currency sign of monetary fields", async () => {
    await setupHTMLBuilder(
        `<span data-oe-model="product.template" data-oe-id="9" data-oe-field="list_price" data-oe-type="monetary" data-oe-expression="product.list_price">
            $&nbsp;<span class="oe_currency_value">750.00</span>
        </span>`
    );
    expect(":iframe span[data-oe-type]").toHaveProperty("isContentEditable", false);
    expect(":iframe span.oe_currency_value").toHaveProperty("isContentEditable", true);
});

test("clicking on the monetary field should select the amount", async () => {
    const { getEditor } = await setupHTMLBuilder(
        `<span data-oe-model="product.template" data-oe-id="9" data-oe-field="list_price" data-oe-type="monetary" data-oe-expression="product.list_price">
            $<span class="span-in-currency"/>&nbsp;<span class="oe_currency_value">750.00</span>
        </span>`
    );
    const editor = getEditor();
    await click(":iframe span.span-in-currency");
    expect(
        editor.shared.selection.areNodeContentsFullySelected(
            queryOne(":iframe span.oe_currency_value")
        )
    ).toBe(true, { message: "value of monetary field is selected" });
});

test("should restrict the monetary field to numeric characters only", async () => {
    const { getEditor } = await setupHTMLBuilder(
        `<span data-oe-model="product.template" data-oe-id="9" data-oe-field="list_price" data-oe-type="monetary" data-oe-expression="product.list_price">
            $<span class="span-in-currency"/>&nbsp;<span class="oe_currency_value">750.00</span>
        </span>`
    );
    const editor = getEditor();
    const monetaryField = queryOne(":iframe span.span-in-currency span.oe_currency_value");
    editor.shared.selection.focusEditable();
    editor.shared.selection.setSelection({
        anchorNode: monetaryField,
        anchorOffset: nodeSize(monetaryField),
    });
    await animationFrame();
    const testCharacters = [
        "1", // digit - should allow
        ".", // first dot - should allow (but field already has decimal)
        "0", // digit - should allow
        "a", // letter - should block
        ".", // second dot - should block (decimal exists)
        "$", // symbol - should block
        " ", // space - should block
        "5", // digit - should allow
    ];
    for (const char of testCharacters) {
        // Dispatch a beforeinput event to validate the character.
        const [beforeinputEvent] = await manuallyDispatchProgrammaticEvent.silent(
            monetaryField,
            "beforeinput",
            { inputType: "insertText", data: char }
        );

        // If the character is blocked, skip insertion.
        if (beforeinputEvent.defaultPrevented) {
            continue;
        }

        editor.document.execCommand("insertText", false, char);
    }

    expect(monetaryField).toHaveText("750.00105");
});

test("should allow numeric characters & one decimal on pasting into monetary field", async () => {
    const { getEditor } = await setupHTMLBuilder(
        `<span data-oe-model="product.template" data-oe-id="9" data-oe-field="list_price" data-oe-type="monetary" data-oe-expression="product.list_price">
            $<span class="span-in-currency"/>&nbsp;<span class="oe_currency_value">750.00</span>
        </span>`
    );
    const editor = getEditor();
    const monetaryField = queryOne(":iframe span.span-in-currency span.oe_currency_value");
    // Select the entire monetary field.
    await click(monetaryField);
    await animationFrame();
    expect(editor.shared.selection.areNodeContentsFullySelected(monetaryField)).toBe(true);

    // Only digits and a single decimal should be kept.
    pasteText(editor, "12.3.4abc5-6_7..8/9");
    expect(monetaryField).toHaveText("12.3456789");

    // Only digits should be extracted and appended.
    editor.shared.selection.setCursorEnd(monetaryField);
    await animationFrame();
    pasteText(
        editor,
        `<div>
            Price: <strong>12.3</strong><span>.4</span>
            <p>abc</p>
            <u data-attr="test">5-6_7</u>
            <br/>
            <section>..8/9</section>
            &nbsp;
            <span>More: <em>99.001</em></span>
        </div>`
    );
    expect(monetaryField).toHaveText("12.345678912345678999001");
});
