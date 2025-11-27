import { Component, xml } from "@odoo/owl";
import { registry } from "@web/core/registry";
import {
    appTranslateFn,
    getTranslationLink,
    isTranslateModeEnabled,
    parseTranslatedText,
    S_IGNORE_TRANSLATION,
} from "../l10n/translation";
import { makePopover } from "../popover/popover_hook";

/**
 * @typedef {import("../l10n/translation").ContextualizedTranslation} ContextualizedTranslation
 *
 * @typedef {[position: string, translations: ContextualizedTranslation[]]} PositionTranslations
 */

/**
 * @param {string} attributeValue
 */
function attributeToTranslationInfo(attributeValue) {
    return JSON.parse(attributeValue);
}

/**
 * @param {PositionTranslations[]} translationInfo
 */
function translationInfoToAttribute(translationInfo) {
    return JSON.stringify(translationInfo);
}

/**
 * @param {string} source
 * @param  {...unknown} substitutions
 */
function _(source, ...substitutions) {
    return appTranslateFn(source, S_IGNORE_TRANSLATION, ...substitutions);
}

class TranslateModeService {
    dependencies = ["popover"];

    start(env, { popover: popoverService }) {
        if (!isTranslateModeEnabled()) {
            if (env.debug.includes("translate")) {
                console.warn(
                    `Translate mode deactivated: current language is already English (United States)`
                );
            }
            return;
        }

        this.lastTranslations = "";
        this.observedDocuments = new Set();
        this.onPointerOver = this.onPointerOver.bind(this);
        this.observer = new MutationObserver(this.onMutation.bind(this));
        this.popover = makePopover(popoverService.add, TranslationPopover, {
            onClose: () => {
                this.lastTranslations = "";
            },
        });

        this.addDocument(document);

        // Initial scan
        console.time("Initial scan");
        const scanner = new TranslationScanner(document.body);
        for (const document of scanner.addedDocuments) {
            this.addDocument(document);
        }
        scanner.applyAttributes();
        console.timeEnd("Initial scan");

        this.observe();
    }

    /**
     * @param {Document} document
     */
    addDocument(document) {
        if (this.observedDocuments.has(document)) {
            return;
        }
        this.observedDocuments.add(document);

        document.addEventListener("pointerover", this.onPointerOver, true);
    }

    stop() {
        this.disconnect();

        for (const document of this.observedDocuments) {
            document.removeEventListener("pointerover", this.onPointerOver, true);
        }
    }

    disconnect() {
        this.observer.disconnect();
    }

    observe() {
        for (const { head, body } of this.observedDocuments) {
            for (const title of head.getElementsByTagName("title")) {
                this.observer.observe(title, {
                    characterData: true,
                    childList: true,
                    subtree: true,
                });
            }
            this.observer.observe(body, {
                attributes: true,
                characterData: true,
                childList: true,
                subtree: true,
            });
        }
    }

    /** @type {MutationCallback} */
    onMutation(mutations, observer) {
        console.time("Mutation scan");
        mutations.push(...observer.takeRecords());
        this.disconnect();

        const scanner = new TranslationScanner();
        for (const mutation of mutations) {
            if (mutation.target) {
                scanner.addNode(mutation.target);
            }
        }
        for (const document of scanner.addedDocuments) {
            this.addDocument(document);
        }
        scanner.applyAttributes();

        this.observe();
        console.timeEnd("Mutation scan");
    }

    /**
     * @param {PointerEvent} ev
     */
    onPointerOver(ev) {
        /**
         * @type {Record<string, ContextualizedTranslation & {
         *  link: string;
         *  positions: string[];
         * }>}
         */
        const translationDict = {};
        for (const parent of ev.composedPath()) {
            if (parent.nodeType !== Node.ELEMENT_NODE) {
                continue;
            }
            const attrInfo = parent.getAttribute(DATA_TRANSLATION_INFO);
            if (!attrInfo) {
                continue;
            }
            const info = attributeToTranslationInfo(attrInfo);
            for (const [qualifiedName, translations] of info) {
                for (const { context, translated, source, translation } of translations) {
                    translationDict[source] ||= {
                        context,
                        link: getTranslationLink(source, context),
                        positions: [],
                        source,
                        translated,
                        translation,
                    };
                    translationDict[source].positions.push(qualifiedName);
                }
            }
        }
        const translations = Object.values(translationDict);
        if (translations.length) {
            const strTranslations = JSON.stringify(translations);
            if (strTranslations !== this.lastTranslations) {
                this.popover.open(ev.target, { translations });
            }
            this.lastTranslations = strTranslations;
        }
    }
}

class TranslationScanner {
    /** @type {Set<Document>} */
    addedDocuments = new Set();
    /** @type {Map<Element, PositionTranslations[]>} */
    elementTranslations = new Map();

    /**
     * @param {...Node} [nodes]
     */
    constructor(...nodes) {
        for (const node of nodes) {
            this.addNode(node);
        }
    }

    /**
     * @param {Node} node
     */
    addNode(node) {
        switch (node.nodeType) {
            case Node.ELEMENT_NODE: {
                if (node.closest(`[${DATA_IGNORE_TRANSLATION}]`)) {
                    return this;
                }
                if (node.nodeName === "IFRAME") {
                    this.addedDocuments.add(node.contentDocument);
                } else if (node.nodeName === "TITLE") {
                    this.translateProperty(node, "textContent", true);
                    return;
                }
                break;
            }
            case Node.TEXT_NODE: {
                const parent = node.parentElement;
                if (parent && !parent.closest(`[${DATA_IGNORE_TRANSLATION}]`)) {
                    this.translateProperty(node, "textContent");
                }
                return this;
            }
            default: {
                return this;
            }
        }

        // Scan children first to replace translated string on the deepest possible
        // level
        for (const childNode of node.childNodes) {
            this.addNode(childNode);
        }

        // Replace and highlight element translated attributes
        for (const attributeName of TRANSLATED_ATTRIBUTES) {
            this.translateAttribute(node, attributeName);
        }

        // Replace and highlight translated properties
        for (const propertyName of TRANSLATED_PROPERTIES) {
            this.translateProperty(node, propertyName);
        }

        return this;
    }

    applyAttributes() {
        for (const [el, translations] of this.elementTranslations) {
            const classNames = new Set();
            let total = 0;
            let translatedCount = 0;
            for (const [position, positionTranslations] of translations) {
                for (const { translated } of positionTranslations) {
                    total++;
                    translatedCount += Number(translated);
                }
                if (position === "textContent") {
                    classNames.add(CLASS_NAMES.translatableText);
                } else {
                    classNames.add(CLASS_NAMES.translatableAttribute);
                }
            }
            if (translatedCount === 0 && total) {
                classNames.add(CLASS_NAMES.notTranslated);
            } else if (translatedCount < total) {
                classNames.add(CLASS_NAMES.partiallyTranslated);
            }

            el.classList.add(...classNames);
            el.setAttribute(DATA_TRANSLATION_INFO, translationInfoToAttribute(translations));
        }
        this.addedDocuments.clear();
        this.elementTranslations.clear();
        return this;
    }

    /**
     * @param {Node} node
     */
    getElementInfo(node) {
        const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
        if (!el) {
            return null;
        }
        /** @type {PositionTranslations[]} */
        let info;
        for (const [root, rootTranslations] of this.elementTranslations) {
            if (root === el || root.contains(el)) {
                // Element *is contained* within an existing element:
                // -> return the parent info
                return rootTranslations;
            }
            if (el.contains(root)) {
                // Element *contains* an existing element:
                // -> replace that element with the given one and retrieve the existing
                //  info
                this.elementTranslations.delete(root);
                info = rootTranslations;
                break;
            }
        }
        info ||= [];
        this.elementTranslations.set(el, info);
        return info;
    }

    /**
     * @param {Node} node
     * @param {string} attributeName
     * @param {boolean} [noAttributes]
     */
    translateAttribute(node, attributeName, noAttributes) {
        const rawValue = node.getAttribute(attributeName);
        if (typeof rawValue !== "string") {
            return;
        }

        const { translations, value } = parseTranslatedText(rawValue.trim());
        if (!translations.length) {
            return;
        }

        node.setAttribute(attributeName, value);
        if (noAttributes) {
            return;
        }

        const info = this.getElementInfo(node);
        if (info) {
            info.push([attributeName, translations]);
        }
    }

    /**
     * @param {Node} node
     * @param {string} property
     * @param {boolean} [noAttributes]
     */
    translateProperty(node, property, noAttributes) {
        const rawValue = node[property];
        if (typeof rawValue !== "string") {
            return;
        }

        const { translations, value } = parseTranslatedText(rawValue.trim());
        if (!translations.length) {
            return;
        }

        node[property] = value;
        if (noAttributes) {
            return;
        }

        const info = this.getElementInfo(node);
        if (info) {
            info.push([property, translations]);
        }
    }
}

const CLASS_NAMES = {
    translatableAttribute: "o-translatable-attribute",
    translatableText: "o-translatable-text",
    notTranslated: "o-not-translated",
    partiallyTranslated: "o-partially-translated",
};
const DATA_IGNORE_TRANSLATION = "data-ignore-translation";
const DATA_TRANSLATION_INFO = "data-translation-info";
const TRANSLATED_ATTRIBUTES = [
    "alt",
    "aria-label",
    "aria-placeholder",
    "aria-roledescription",
    "aria-valuetext",
    "label",
    "placeholder",
    "title",
    "o-we-hint-text",
];
const TRANSLATED_PROPERTIES = ["textContent", "value"];

export class TranslationPopover extends Component {
    static props = {
        translations: {
            type: Array,
            element: {
                type: Object,
                shape: {
                    context: String,
                    link: String,
                    positions: { type: Array, element: String },
                    source: String,
                    translated: Boolean,
                    translation: String,
                },
            },
        },
        close: Function,
    };
    static template = xml`
        <div class="o-translate-popover-grid gap-2 p-2" t-translation="off" ${DATA_IGNORE_TRANSLATION}="">
            <t t-foreach="props.translations" t-as="info" t-key="info_index">
                <span>
                    <t t-if="info.translated">
                        "<strong class="text-info" t-esc="info.source" />"
                        →
                        "<strong class="text-success" t-esc="info.translation" />"
                    </t>
                    <t t-else="">
                        "<strong class="text-info" t-esc="info.source" />"
                        →
                        <strong class="text-danger" t-esc="LABELS.notTranslated" />
                    </t>
                </span>
                <span class="d-flex align-items-center gap-2">
                    <span>
                        <t t-esc="info.positions.length === 1 ? LABELS.position : LABELS.positions" />
                        <t t-foreach="info.positions" t-as="position" t-key="position_index">
                            <strong class="text-primary ms-1" t-esc="position" /><t t-if="!position_last">,</t>
                        </t>
                    </span>
                    <span>
                        <t t-esc="LABELS.module" />
                        <strong class="text-primary ms-1" t-esc="info.context" />
                    </span>
                    <span>
                        <a t-att-href="info.link" target="_blank" t-att-title="LABELS.editTranslation">
                            <i class="fa fa-external-link" />
                        </a>
                    </span>
                </span>
            </t>
        </div>
    `;

    LABELS = {
        editTranslation: _`Edit translation`,
        module: _`module:`,
        notTranslated: _`not translated`,
        position: _`position:`,
        positions: _`positions:`,
        source: _`source:`,
    };
}

export const translateModeService = new TranslateModeService();

registry.category("services").add("translate-mode", translateModeService);
