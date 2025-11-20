import { markup } from "@odoo/owl";
import { formatList } from "@web/core/l10n/utils";
import { isIterable } from "@web/core/utils/arrays";
import { siphash } from "@web/core/utils/hash";
import { htmlSprintf } from "@web/core/utils/html";
import { isObject } from "@web/core/utils/objects";
import { sprintf } from "@web/core/utils/strings";
import { session } from "@web/session";
import { user } from "../user";

/**
 * @typedef {ReturnType<markup>} Markup
 *
 * @typedef {{
 *  context: string;
 *  translated: boolean;
 *  source: string;
 *  translation: string;
 * }} ContextualizedTranslation
 */

function getLang() {
    if (currentLang === null) {
        [currentLang] = user.lang.split("-");
    }
    return currentLang;
}

/**
 * Same behavior as sprintf, but doing two additional things:
 * - If any of the provided values is an iterable, it will format its items
 *   as a language-specific formatted string representing the elements of the
 *   list.
 * - If any of the provided values is a markup, it will escape all non-markup
 *   content before performing the interpolation, then wraps the result in a
 *   markup.
 *
 * @param {string} str The string with placeholders (%s) to insert values into.
 * @param  {unknown[]} values Primitive values to insert in place of placeholders.
 * @returns {string | Markup | TranslatedString}
 */
function safeFormatAndSprintf(str, values) {
    let hasMarkup = false;
    let valuesObject = values;
    if (values.length === 1 && isObject(values[0])) {
        valuesObject = values[0];
    }
    for (const [key, value] of Object.entries(valuesObject)) {
        // The `!(value instanceof String)` check is to prevent interpreting `Markup` and `TranslatedString`
        // objects as iterables, since they are both subclasses of `String`.
        if (isIterable(value) && !(value instanceof String)) {
            valuesObject[key] = formatList(value);
        }
        hasMarkup ||= value instanceof Markup;
    }
    if (hasMarkup) {
        return htmlSprintf(str, ...values);
    }
    return sprintf(str, ...values);
}

const DEFAULT_LANG = "en-US";
const DEFAULT_MODULE = "base";
/**
 * !TODO: replace by a parser... JS does not support (?R) recursion in regexes so this is not possible
 * Translate URL is constructed based on the following pattern:
 *
 * <ORIGIN>/translate/odoo-<VERSION_NUMBER>/<LANGUAGE>/?checksum=<TERM_HASH>
 *
 * Where:
 * - ORIGIN = translate.odoo.com
 * - VERSION_NUMBER = current stable version
 * - LANGUAGE = language code ("en", "fr", etc.)
 * - TERM_HASH = SipHash 2-4 representation of the given term, using {@link WEBLATE_SIPHASH_KEY}
 */
const ODOO_TRANSLATE_URL = "https://translate.odoo.com/translate/odoo-";
const R_CONTEXTUALIZED_TRANSLATION = new RegExp(
    [
        /_\(/, // starting delimiter
        /(?<context>[/\w-]+),/, // translation context (i.e. module)
        /(?<translated>0|1)/, // 1 if translated, else 0
        /\{(?<source>.*?)\}/, // source string
        /\[(?<translation>.*)\]/, // translated string
        /\)/, // ending delimiter
    ]
        .map((re) => String(re).slice(1, -1))
        .join("")
);
/**
 * Hard-coded hash key used to generate SipHash 2-4 hexadecimal hash reprenstation
 * of translated terms.
 *
 * This has been extracted directly from the official Weblate repository:
 * @see https://github.com/WeblateOrg/weblate/blob/main/weblate/utils/hash.py#L23
 */
const WEBLATE_SIPHASH_KEY = "Weblate Sip Hash";

const Markup = markup().constructor;
/** @type {Map<string, string>} */
const termHashes = new Map();
/** @type {string | null} */
let currentLang = null;

/**
 * Translates a term, or returns the term as it is if no translation can be
 * found.
 *
 * Extra positional arguments are inserted in place of %s placeholders.
 *
 * If the first extra argument is an object, the keys of that object are used to
 * map its entries to keyworded placeholders (%(kw_placeholder)s) for
 * replacement.
 *
 * If one or more of the extra arguments are iterables, they will be turned
 * into language-specific formatted strings representing the elements of the
 * list.
 *
 * If at least one of the extra arguments is a markup, the translation and
 * non-markup content are escaped, and the result is wrapped in a markup.
 *
 * @example
 * _t("Good morning"); // "Bonjour"
 * _t("Good morning %s", user.name); // "Bonjour Marc"
 * _t("Good morning %(newcomer)s, goodbye %(departer)s", { newcomer: Marc, departer: Mitchel }); // Bonjour Marc, au revoir Mitchel
 * _t("I love %s", markup`<blink>Minecraft</blink>`); // Markup {"J'adore <blink>Minecraft</blink>"}
 * _t("Good morning %s!", ["Mitchell", "Marc", "Louis"]); // Bonjour Mitchell, Marc et Louis !
 *
 * @param {string | Parameters<typeof String["raw"]>[0]} source
 * @param {...unknown} substitutions
 * @returns {string | Markup | TranslatedString}
 */
export function _t(source, ...substitutions) {
    if (Array.isArray(source.raw)) {
        source = source.raw.join("%s");
    }
    return appTranslateFn(source, odoo.translationContext, substitutions);
}

/**
 * This is a wrapper for _t that the transpiler injects in its place
 * to provide the knowledge of the module from which it was called.
 *
 * Providing the context of the module is useful to avoid conflicting
 * translations, e.g. "table" has a different meaning depending on the module:
 * the table of a restaurant (POS module) vs. a spreadsheet table.
 *
 * @param {string} source The term to translate
 * @param {string} moduleName The name of the module, used as a context key to
 * retrieve the translation.
 * @param  {...unknown} substitutions The other arguments passed to _t.
 * @returns {string | Markup | TranslatedString}
 */
export function appTranslateFn(source, moduleName, ...substitutions) {
    const string = new TranslatedString(source, substitutions, moduleName);
    return string.lazy ? string : string.valueOf();
}

/**
 * @param {string} source
 */
export function getTranslationChecksum(source) {
    if (!termHashes.has(source)) {
        termHashes.set(source, siphash(WEBLATE_SIPHASH_KEY, source));
    }
    return termHashes.get(source);
}

/**
 * @param {string} source
 * @param {string} context
 */
export function getTranslationLink(source, context) {
    const version = session.server_version_info[0];
    const checksum = getTranslationChecksum(source);
    return `${ODOO_TRANSLATE_URL}${version}/${context}/${getLang()}/?checksum=${checksum}`;
}

/**
 * @param {string} text
 */
export function hasTranslatedText(text) {
    return text && R_CONTEXTUALIZED_TRANSLATION.test(text);
}

export function isTranslateModeEnabled() {
    return odoo.debug.includes("translate") && user.lang !== DEFAULT_LANG;
}

/**
 * Load the installed languages long names and code
 *
 * The result of the call is put in cache.
 * If any new language is installed, a full page refresh will happen,
 * so there is no need invalidate it.
 */
export async function loadLanguages(orm) {
    if (!loadLanguages.installedLanguages) {
        loadLanguages.installedLanguages = await orm.call("res.lang", "get_installed");
    }
    return loadLanguages.installedLanguages;
}

/**
 * @param {string} text
 */
export function parseTranslatedText(text) {
    /** @type {ContextualizedTranslation[]} */
    const translations = [];
    if (!text || !R_CONTEXTUALIZED_TRANSLATION.test(text)) {
        return {
            translations,
            value: text,
        };
    }
    const translationStack = [];
    let pendingChars = "";
    let result = "";
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        pendingChars += char;
        if (char === "_" && text[i + 1] === "(") {
            pendingChars += text[++i];
            translationStack.push([1, "", "", "", ""]);
            continue;
        } else if (!translationStack.length) {
            continue;
        }
        const currentTranslation = translationStack.at(-1);
        const partIndex = currentTranslation[0];
        if (char === "," && partIndex === 1) {
            currentTranslation[0] = 2;
        } else if (char === "{" && partIndex === 2) {
            currentTranslation[0] = 3;
        } else if (char === "}" && text[i + 1] === "[" && partIndex === 3) {
            pendingChars += text[++i];
            currentTranslation[0] = 4;
        } else if (char === "]" && text[i + 1] === ")" && partIndex === 4) {
            i++;
            // Add translation to result
            const [, context, translated, source, translation] = translationStack.pop();
            if (translationStack.length) {
                translationStack.at(-1)[4] += translation;
            } else {
                result += translation;
            }
            translations.push({
                context,
                translated: translated === "1",
                source,
                translation,
            });
            pendingChars = "";
        } else {
            // Not a special character: add the char to the current part
            currentTranslation[partIndex] += char;
        }
    }
    return {
        translations,
        value: result + pendingChars,
    };
}

export class TranslatedString extends String {
    /** @type {string} */
    context;
    lazy = false;
    translated = false;
    translation = "";

    /**
     * @private
     * @type {string | null}
     */
    _value = null;

    /**
     *
     * @param {string} value
     * @param {unknown[]} substitutions
     * @param {string | null} [context]
     */
    constructor(value, substitutions, context) {
        super(value);

        if (typeof value === "string" && !value.trim()) {
            // Empty value: no need for any kind of translation
            return new String(value);
        }

        this.lazy = !translatedTerms[translationLoaded];
        this.substitutions = substitutions;
        this.context = context || DEFAULT_MODULE;
    }

    toString() {
        return this.valueOf();
    }

    valueOf() {
        if (this._value !== null) {
            return this._value;
        }
        const source = super.valueOf();
        if (this.lazy && !translatedTerms[translationLoaded]) {
            // Evaluate lazy translated string while translations are not loaded
            // -> error
            throw new Error(`Cannot translate string: translations have not been loaded`);
        }
        let translation = translatedTerms[this.context]?.[source] ?? translatedTermsGlobal[source];
        const translated = typeof translation === "string";
        if (!translated) {
            // No translation: fallback to source term
            translation = source;
        }
        if (this.substitutions.length) {
            translation = safeFormatAndSprintf(translation, this.substitutions);
        }
        this.translation = typeof translation === "string" ? translation : String(translation);
        if (!isTranslateModeEnabled() || this.context === S_IGNORE_TRANSLATION) {
            this._value = this.translation;
            return this._value;
        }
        this._value = `_(${this.context},${Number(translated)}{${source}}[${this.translation}])`;
        return this._value;
    }
}
export const S_IGNORE_TRANSLATION = Symbol("no-translate");

export const translationLoaded = Symbol("translationLoaded");
export const translatedTerms = {
    [translationLoaded]: false,
};
/**
 * Contains all the translated terms. Unlike "translatedTerms", there is no
 * "namespacing" by module. It is used as a fallback when no translation is
 * found within the module's context, or when the context is not known.
 */
export const translatedTermsGlobal = Object.create(null);
export const translationResolvers = Promise.withResolvers();
export const translationIsReady = translationResolvers.promise;
