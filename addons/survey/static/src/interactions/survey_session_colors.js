/**
 * Small tool that returns common colors for survey session interactions.
 */
const COLORS = [
    // the same colors as those used in odoo reporting
    "31,119,180",
    "255,127,14",
    "174,199,232",
    "255,187,120",
    "44,160,44",
    "152,223,138",
    "214,39,40",
    "255,152,150",
    "148,103,189",
    "197,176,213",
    "140,86,75",
    "196,156,148",
    "227,119,194",
    "247,182,210",
    "127,127,127",
    "199,199,199",
    "188,189,34",
    "219,219,141",
    "23,190,207",
    "158,218,229",
];

export default COLORS;

export function getStringColor(str, paletteSize=COLORS.length) {
    const charsSum = Array.from(str).reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return COLORS[charsSum % paletteSize];
}
