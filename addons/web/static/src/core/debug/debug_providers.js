import { _t } from "@web/core/l10n/translation";
import { browser } from "../browser/browser";
import { router } from "../browser/router";
import { registry } from "../registry";

/**
 * @param {import("@web/env").OdooEnv} env
 * @param {"add" | "clear" | "delete"} operation
 * @param {string} [mode]
 */
function updateDebugMode(env, operation, mode) {
    const existingDebugModes = new Set(env.debug.split(",").filter(Boolean));
    switch (operation) {
        case "clear": {
            existingDebugModes.clear();
            break;
        }
        case "delete": {
            existingDebugModes.delete(mode);
            break;
        }
        default: {
            for (const existingMode of existingDebugModes) {
                // Clear existing non-special debug keys when adding a new one
                if (!SPECIAL_DEBUG_MODES.includes(existingMode)) {
                    existingDebugModes.delete(existingMode);
                }
            }
            existingDebugModes.add(mode);
        }
    }
    router.pushState({ debug: [...existingDebugModes].join(",") }, { reload: true });
}

const DEBUG_KEY = "debug";
const SPECIAL_DEBUG_MODES = ["assets", "translate"];

const commandProviderRegistry = registry.category("command_provider");

commandProviderRegistry.add("debug", {
    provide: (env, options) => {
        /**
         * @param {{
         *  name: string;
         *  operation: "add" | "clear" | "delete";
         *  debugMode?: string;
         * }} params
         */
        function makeCommandDebugItem(params) {
            return {
                action: updateDebugMode.bind(null, env, params.operation, params.debugMode),
                category: DEBUG_KEY,
                name: params.name,
            };
        }

        const result = [];
        if (env.debug) {
            // Activate "assets" debug
            if (!env.debug.includes("assets")) {
                result.push(
                    makeCommandDebugItem({
                        name: _t("Activate debug mode (with assets) (%s)", DEBUG_KEY),
                        operation: "add",
                        debugMode: "assets",
                    })
                );
            }
            // Toggle "translate" debug
            if (env.debug.includes("translate")) {
                result.push(
                    makeCommandDebugItem({
                        name: _t("Deactivate interactive translation mode"),
                        operation: "delete",
                        debugMode: "translate",
                    })
                );
            } else {
                result.push(
                    makeCommandDebugItem({
                        name: _t("Activate interactive translation mode"),
                        operation: "add",
                        debugMode: "translate",
                    })
                );
            }
            // Other available debug commands
            result.push(
                makeCommandDebugItem({
                    name: _t("Deactivate debug mode"),
                    operation: "clear",
                }),
                {
                    action() {
                        browser.open("/web/tests?debug=assets");
                    },
                    category: DEBUG_KEY,
                    name: _t("Run Unit Tests"),
                }
            );
        } else {
            switch (options.searchValue.toLowerCase().trim()) {
                case "translate": {
                    // Only translate
                    result.push(
                        makeCommandDebugItem({
                            name: _t("Activate interactive translation mode"),
                            operation: "add",
                            debugMode: "translate",
                        })
                    );
                    break;
                }
                case DEBUG_KEY: {
                    // All debug modes
                    result.push(
                        makeCommandDebugItem({
                            name: _t("Activate debug mode (%s)", DEBUG_KEY),
                            operation: "add",
                            debugMode: "1",
                        }),
                        makeCommandDebugItem({
                            name: _t("Activate debug mode (with assets) (%s)", DEBUG_KEY),
                            operation: "add",
                            debugMode: "assets",
                        }),
                        makeCommandDebugItem({
                            name: _t("Activate interactive translation mode"),
                            operation: "add",
                            debugMode: "translate",
                        })
                    );
                    break;
                }
            }
        }
        return result;
    },
});
