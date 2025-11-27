import { onWillDestroy, useRef, useState } from "@odoo/owl";
import { ImgGroup } from "@html_builder/core/img_group";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { useThrottleForAnimation } from "@web/core/utils/timing";
import { getShapeURL } from "../image/image_helpers";
import { useHotkey } from "@web/core/hotkeys/hotkey_hook";
import { useAutofocus } from "@web/core/utils/hooks";
// import { rgbToHex } from "@web/core/utils/colors";

export class ShapeSelector extends BaseOptionComponent {
    static template = "html_builder.shapeSelector";
    static props = {
        onClose: Function,
        selectorTitle: String,
        shapeGroups: Object,
        shapeActionId: String,
        buttonWrapperClassName: { type: String, optional: true },
        imgThroughDiv: { type: Boolean, optional: true },
        getShapeUrl: { type: Function, optional: true },
        getImplicitColors: { type: Function, optional: true },
        currentColors: { type: Object, optional: true },
        currentFlip: { type: Array, optional: true },
    };
    static components = { ImgGroup };
    setup() {
        super.setup();
        this.rootRef = useRef("root");
        this.tabsRef = useRef("tabs");
        this.state = useState({ activeGroup: "basic" });
        this.onScroll = useThrottleForAnimation(this._onScroll);
        useHotkey("escape", () => this.props.onClose());
        useAutofocus({ refName: "backButton" });
        this.shapePositionCache = this._extractShapePositionsFromCSS();
        this.injectShapeColorStyles();
        onWillDestroy(() => {
            document.getElementById("shape-selector-custom-colors")?.remove();
        });
    }

    /**
     * Extracts background-position values for all shapes directly from CSS rules.
     * This avoids the need to create temporary DOM elements.
     *
     * @returns {Map<string, string>} Map of shape class names to background-position values
     */
    _extractShapePositionsFromCSS() {
        const positions = new Map();

        for (const styleSheet of document.styleSheets) {
            // Skip cross-origin stylesheets
            if (styleSheet.href && new URL(styleSheet.href).origin !== location.origin) {
                continue;
            }
            for (const rule of styleSheet.cssRules) {
                // Look for rules like ".o_we_shape.o_html_builder_Connections_01"
                if (rule.selectorText?.includes(".o_we_shape.o_")) {
                    const match = rule.selectorText.match(/\.o_we_shape\.(o_[a-zA-Z0-9_]+)/);
                    if (match && rule.style.backgroundPosition) {
                        positions.set(match[1], rule.style.backgroundPosition);
                    }
                }
            }
        }

        return positions;
    }

    /**
     * Injects CSS to override shape background-image URLs with current colors
     * and applies flip transformations.
     * This allows the shape selector to show shapes with the user's selected colors and flip.
     */
    injectShapeColorStyles() {
        const styleId = "shape-selector-custom-colors";
        let styleEl = document.getElementById(styleId);

        if (!styleEl) {
            styleEl = document.createElement("style");
            styleEl.id = styleId;
            document.head.appendChild(styleEl);
        }

        // Build CSS rules for each shape
        const cssRules = [];
        const computedColors = { classic: {}, connection: {} };
        for (const group of Object.values(this.props.shapeGroups)) {
            for (const subgroup of Object.values(group.subgroups)) {
                for (const [shapePath] of Object.entries(subgroup.shapes)) {
                    const result = this.getShapeUrlWithColors(shapePath, computedColors);
                    if (!result.hasChanges) {
                        continue;
                    }
                    const shapeClass = this.getShapeClass(shapePath);
                    const flipPosition = this.getFlipBackgroundPosition(shapePath);
                    // let backgroundColorRule = "";
                    // if (result.brighterColor) {
                    //     const luminance = this.getLuminance(result.brighterColor);
                    //     if (luminance > 200) {
                    //         backgroundColorRule =
                    //             "background-color: rgba(64, 64, 64, 0.4) !important;";
                    //     }
                    // }

                    const rule = `
                        .o_we_shape_btn_content .o_we_shape.${shapeClass} {
                            background-image: url("${result.url}") !important;
                            ${
                                flipPosition
                                    ? `background-position: ${flipPosition} !important;`
                                    : ""
                            }
                            }
                            `;
                    // ${backgroundColorRule}
                    cssRules.push(rule);
                }
            }
        }

        styleEl.textContent = cssRules.join("\n");
    }
    // getLuminance(color) {
    //     const hexColor = rgbToHex(color);
    //     const r = parseInt(hexColor.slice(1, 3), 16);
    //     const g = parseInt(hexColor.slice(3, 5), 16);
    //     const b = parseInt(hexColor.slice(5), 16);
    //     return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    // }

    /**
     * Generates a shape URL with current colors and flip applied.
     * Uses getImplicitColors to compute the correct colors for each shape.
     *
     * @param {string} shapePath - The shape path
     * @param {Object} computedColors - Cache object with classic and connection colors
     * @param {string|null} flipParams - Pre-computed flip parameter string
     * @returns {Object} Object with `url`, `hasChanges` flag, and `brighterColor`
     */
    getShapeUrlWithColors(shapePath, computedColors) {
        const defaultUrl = this.getShapeUrl(shapePath);

        if (!defaultUrl) {
            return { url: "", hasChanges: false };
            // return { url: "", hasChanges: false, brighterColor: null };
        }
        const url = new URL(defaultUrl, window.location.origin);
        const defaultParams = new URLSearchParams(url.search);
        let hasChanges = false;
        // let brighterColor = null;
        // const colorsUsed = [];
        const colorCache = shapePath.includes("html_builder/Connections/")
            ? computedColors.connection
            : computedColors.classic;

        let allColorsCached = true;
        for (const colorName of defaultParams.keys()) {
            if (!colorCache[colorName]) {
                allColorsCached = false;
                break;
            }
        }

        if (allColorsCached) {
            for (const [colorName, colorValue] of Object.entries(colorCache)) {
                if (defaultParams.has(colorName)) {
                    const currentValue = defaultParams.get(colorName);
                    if (currentValue !== colorValue) {
                        defaultParams.set(colorName, colorValue);
                        hasChanges = true;
                    }
                    // colorsUsed.push(colorValue);
                }
            }
        } else {
            const editingElement = this.env.getEditingElement();

            if (this.props.getImplicitColors && editingElement) {
                const implicitColors = this.props.getImplicitColors(
                    editingElement,
                    shapePath,
                    this.props.currentColors || {}
                );
                for (const [colorName, colorValue] of Object.entries(implicitColors)) {
                    if (defaultParams.has(colorName)) {
                        colorCache[colorName] = colorValue;
                        const currentValue = defaultParams.get(colorName);
                        if (currentValue !== colorValue) {
                            defaultParams.set(colorName, colorValue);
                            hasChanges = true;
                        }
                        // colorsUsed.push(colorValue);
                    }
                }
            }
        }

        // if (colorsUsed.length > 0) {
        //     brighterColor = colorsUsed.reduce((brightest, currentColor) => {
        //         const brightestLuminance = this.getLuminance(brightest);
        //         const currentLuminance = this.getLuminance(currentColor);
        //         return currentLuminance > brightestLuminance ? currentColor : brightest;
        //     });
        // }

        if (this.props.currentFlip && this.props.currentFlip.length > 0) {
            defaultParams.set("flip", this.props.currentFlip.sort().join(""));
            hasChanges = true;
        }

        return {
            url: `/html_editor/shape/${encodeURIComponent(
                shapePath
            )}.svg?${defaultParams.toString()}`,
            hasChanges,
            // brighterColor,
        };
    }
    /**
     * Converts a CSS background-position value to a percentage.
     * Handles both numeric values and keywords like "left", "center", "right", "top", "bottom".
     *
     * @param {string} position - The position value (e.g., "50%", "center", "left", "100px")
     * @param {boolean} isVertical - Whether this is a vertical position (affects keyword mapping)
     * @returns {number} The position as a percentage (0-100)
     */
    _convertPositionToPercent(position, isVertical = false) {
        position = position.trim();

        // Handle keywords
        const keywordMap = isVertical
            ? { top: 0, center: 50, bottom: 100 }
            : { left: 0, center: 50, right: 100 };

        if (position in keywordMap) {
            return keywordMap[position];
        } else {
            return 50;
        }
    }

    /**
     * Calculates the background-position value to apply flip transformations for a given shape.
     * Uses pre-extracted CSS positions to avoid DOM manipulation.
     *
     * @param {string} shapePath - The path of the shape (e.g., "html_builder/Connections/01")
     * @returns {string} The flipped background-position
     */
    getFlipBackgroundPosition(shapePath) {
        if (!this.props.currentFlip || this.props.currentFlip.length === 0) {
            return null;
        }

        const shapeClass = this.getShapeClass(shapePath);
        const bgPosition = this.shapePositionCache.get(shapeClass);

        const positions = bgPosition.split(" ");
        const firstTerm = positions[0];
        const secondTerm = positions[1];

        let xPos, yPos;
        // Check if first term is a vertical-only keyword
        if (firstTerm === "top" || firstTerm === "bottom") {
            xPos = this._convertPositionToPercent(secondTerm || "center", false);
            yPos = this._convertPositionToPercent(firstTerm, true);
        } else {
            xPos = this._convertPositionToPercent(firstTerm, false);
            yPos = this._convertPositionToPercent(secondTerm || "center", true);
        }

        xPos = this.props.currentFlip.includes("x") ? 100 - xPos : xPos;
        yPos = this.props.currentFlip.includes("y") ? 100 - yPos : yPos;

        return `${xPos}% ${yPos}%`;
    }
    getShapeUrl(shapePath) {
        return this.props.getShapeUrl ? this.props.getShapeUrl(shapePath) : getShapeURL(shapePath);
    }
    getShapeClass(shapePath) {
        return `o_${shapePath.replaceAll("/", "_")}`;
    }
    scrollToShapes(id) {
        this.rootRef.el
            ?.querySelector(`[data-shape-group-id="${id}"]`)
            ?.scrollIntoView({ behavior: "smooth" });
    }

    _onScroll() {
        const pagerContainerRect = this.rootRef.el.getBoundingClientRect();
        // The threshold for when a menu element is defined as 'active' is half
        // of the container's height. This has a drawback as if a section
        // is too small it might never get `active` if it's the last section.
        const threshold = pagerContainerRect.height / 2;

        const anchorEls = this.tabsRef.el.querySelectorAll(".o-hb-select-pager-tab");
        for (const anchorEl of anchorEls) {
            const groupId = anchorEl.dataset.groupId;
            const sectionEl = this.rootRef.el.querySelector(`[data-shape-group-id="${groupId}"]`);
            const nextSectionEl = sectionEl.nextElementSibling;

            const sectionTop = sectionEl.getBoundingClientRect().top - pagerContainerRect.top;
            const nextSectionTop =
                nextSectionEl && nextSectionEl.getBoundingClientRect().top - pagerContainerRect.top;
            if (sectionTop < threshold && (!nextSectionEl || nextSectionTop > threshold)) {
                this.state.activeGroup = groupId;
            }
        }
    }
}
