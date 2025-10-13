import { expect } from "@odoo/hoot";
import { waitFor, waitForNone } from "@odoo/hoot-dom";

/**
 * Waits for the presence or absence of elements matching the selector,
 * then asserts that the number of elements matches the expected count.
 *
 * @param {string} selector - CSS selector to query elements.
 * @param {number} count - Expected number of elements.
 *  @param {number} timeout - Optional timeout in milliseconds to wait
 */
export async function expectElementCount(selector, count, timeout) {
    if (count === 0) {
        await waitForNone(selector, { timeout });
    } else {
        await waitFor(selector, { timeout });
    }
    expect(selector).toHaveCount(count);
}
