import { Plugin } from "@html_editor/plugin";
import { withSequence } from "@html_editor/utils/resource";
import { ICON_SELECTOR } from "@html_editor/utils/dom_info";
import { fonts } from "@html_editor/utils/fonts";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { renderToFragment } from "@web/core/utils/render";
import { SocialMediaLinks } from "./social_media_links";
import { selectElements } from "@html_editor/utils/dom_traversal";
import { SNIPPET_SPECIFIC, TITLE_LAYOUT_SIZE, ANIMATE } from "@html_builder/utils/option_sequence";
import { BuilderAction } from "@html_builder/core/builder_action";
import { AnimateOption } from "./animate_option";
import { BaseOptionComponent } from "@html_builder/core/utils";

const socialMediaInfo = new Map(
    Object.entries({
        facebook: {
            label: _t("Facebook"),
            iconClass: "fa-facebook",
            extraHostnameRegex: /(^|\.)fb\.(com|me)$/,
        },
        twitter: {
            label: _t("X"),
            iconClass: "fa-twitter",
            extraHostnameRegex: /(^|\.)x\.com$/,
        },
        linkedin: {
            label: _t("LinkedIn"),
            iconClass: "fa-linkedin",
        },
        youtube: {
            label: _t("YouTube"),
            iconClass: "fa-youtube-play",
            extraHostnameRegex: /(^|\.)youtu\.be$/,
        },
        instagram: {
            label: _t("Instagram"),
            iconClass: "fa-instagram",
            extraHostnameRegex: /(^|\.)instagr\.(am|com)$/,
        },
        github: {
            label: _t("GitHub"),
            iconClass: "fa-github",
        },
        tiktok: {
            label: _t("TikTok"),
            iconClass: "fa-tiktok",
        },
        discord: {
            label: _t("Discord"),
            iconClass: "fa-discord",
        },
        "google-play": {
            label: _t("Google Play"),
            iconClass: "fa-google-play",
            // Without this, the default finds 'google' instead
            extraHostnameRegex: /(^|\.)play\.google\.com$/,
        },
        google: {
            label: _t("Google"),
            iconClass: "fa-google",
        },
        whatsapp: {
            label: _t("Whatsapp"),
            iconClass: "fa-whatsapp",
            extraHostnameRegex: /(^|\.)wa\.me$/,
        },
        pinterest: {
            label: _t("Pinterest"),
            iconClass: "fa-pinterest-p",
        },
        kickstarter: {
            label: _t("Kickstarter"),
            iconClass: "fa-kickstarter",
        },
        strava: {
            label: _t("Strava"),
            iconClass: "fa-strava",
        },
        bluesky: {
            label: _t("Bluesky"),
            iconClass: "fa-bluesky",
            extraHostnameRegex: /(^|\.)bsky\.(app|social)$/,
        },
        threads: {
            label: _t("Threads"),
            iconClass: "fa-threads",
        },
    })
);

const defaultAriaLabel = _t("Other social network");

export class SocialMediaOption extends BaseOptionComponent {
    static template = "website.SocialMediaOption";
    static selector = ".s_share, .s_social_media";
}

export class SocialMediaAnimateOption extends AnimateOption {
    static selector = ".s_social_media, .s_share";
    static applyTo = ".s_social_media i.fa, .s_share i.fa";
}

class SocialMediaOptionPlugin extends Plugin {
    static id = "socialMediaOptionPlugin";
    static dependencies = ["history", "animateOption"];
    static shared = [
        "newLinkElement",
        "getAssociatedSocialMedia",
        "removeSocialMediaClasses",
        "removeIconClasses",
        "reorderSocialMediaLink",
    ];
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        builder_options: [
            withSequence(TITLE_LAYOUT_SIZE, SocialMediaOption),
            withSequence(SNIPPET_SPECIFIC, SocialMediaLinks),
            withSequence(ANIMATE, SocialMediaAnimateOption),
        ],
        so_content_addition_selector: [".s_share", ".s_social_media"],
        builder_actions: {
            DeleteSocialMediaLinkAction,
            EditSocialMediaLinkAction,
            AddSocialMediaLinkAction,
        },
        normalize_handlers: this.normalize.bind(this),
        content_not_editable_selectors: [".s_share"],
        content_editable_selectors: [
            ".s_share a > i",
            ".s_share .s_share_title",
            ".s_social_media a > i",
            ".s_social_media .s_social_media_title",
        ],
    };


    /**
     * Normalize runs often; we detect placeholder hrefs (`/website/social/<name>`)
     * and, if any present, do a one-time read of company social fields and fill them.
     *
     * @param {HTMLElement} root
     */
    async normalize(root) {
        const placeholderMap = new Map();
        for (const element of selectElements(root, ".s_social_media > a[href]")) {
            const rawHref = element.getAttribute("href") || "";
            const match = rawHref.match(/(?:https?:\/\/[^/]+)?\/?website\/social\/([a-zA-Z0-9-_]+)/);
            if (match) {
                const name = match[1];
                if (!placeholderMap.has(name)) {
                    placeholderMap.set(name, []);
                }
                placeholderMap.get(name).push(element);
            }
        }
        if (placeholderMap.size > 0) {
            try {
                const websiteId = this.services.website?.currentWebsite?.id;
                if (websiteId) {
                    const websiteRes = await this.services.orm.read("website", [websiteId], ["company_id"]);
                    const companyId = websiteRes?.[0]?.company_id?.[0];
                    if (companyId) {
                        const companyFields = [...placeholderMap.keys()].map((n) => `social_${n}`);
                        const uniqueFields = Array.from(new Set(companyFields));
                        const compRes = await this.services.orm.read("res.company", [companyId], uniqueFields);
                        const companyData = compRes?.[0] || {};
                        for (const [name, elements] of placeholderMap.entries()) {
                            const fieldKey = `social_${name}`;
                            const companyVal = companyData[fieldKey] || "";
                            if (companyVal) {
                                const newHref = this.addHttpsIfNeeded(companyVal);
                                for (const el of elements) {
                                    el.setAttribute("href", newHref);
                                }
                            } else {
                                // Set demo link if no company value
                                const demoHref = this.addHttpsIfNeeded(`www.${name}.com/your-page`);
                                for (const el of elements) {
                                    el.setAttribute("href", demoHref);
                                }
                            }
                        }
                    }
                }
            } catch (e) {
                console.warn("SocialMediaOptionPlugin: company prefill failed", e);
            }
        }
        for (const element of selectElements(root, ".s_social_media > a[href]")) {
            const rawAttr = element.getAttribute("href") || "";
            const newHref = this.addHttpsIfNeeded(rawAttr);
            if (rawAttr !== newHref) {
                element.setAttribute("href", newHref);
            }
            // detect and set icon/class/aria
            this._assignSocialForElement(element);
        }

        // 4) Ensure spacing/newline formatting as before
        for (const element of selectElements(root, ".s_social_media > *")) {
            if (element.nextSibling?.nodeType === Node.TEXT_NODE) {
                while (element.nextSibling.nextSibling?.nodeType === Node.TEXT_NODE) {
                    element.parentNode.removeChild(element.nextSibling);
                }
                if (element.nextSibling.textContent !== "\n") {
                    element.nextSibling.textContent = "\n";
                }
            } else {
                element.after("\n");
            }
            if (element.previousSibling?.nodeType !== Node.TEXT_NODE) {
                element.before("\n");
            }
        }
    }

    /**
     * Detect social network for an <a> and update icon + aria + classes.
     * Works for both prefills and user-entered custom URLs.
     * @param {HTMLElement} anchor
     */
    _assignSocialForElement(anchor) {
        const href = anchor.getAttribute("href") || "";
        const info = this.getAssociatedSocialMedia(href);
        const ariaLabel = info.media?.label || info.name || defaultAriaLabel;
        anchor.setAttribute("aria-label", ariaLabel);

        // remove previous social classes
        this.removeSocialMediaClasses(anchor);

        let iconClass;
        if (info.media) {
            anchor.classList.add(`s_social_media_${info.name}`);
            iconClass = info.media.iconClass;
        } else if (info.name) {
            // fallback to font icons search
            fonts.computeFonts();
            iconClass = fonts.fontIcons[0].alias
                .filter((el) => el.replace(/^fa-/, "").includes(info.name))
                .reduce((a, b) => (a.length && a.length <= b.length ? a : b), "");
        }

        if (iconClass) {
            this.removeIconClasses(anchor);
            const iconEl = anchor.querySelector(ICON_SELECTOR);
            if (iconEl) {
                iconEl.classList.add(iconClass);
            }
        }
    }

    /**
     * Strip an element from the classes associated to social media
     * @param { HTMLElement } el
     */
    removeSocialMediaClasses(el) {
        for (const c of Array.from(el.classList)) {
            if (c.startsWith("s_social_media_")) {
                el.classList.remove(c);
            }
        }
    }
    /**
     * Strip an element from the classes associated to an icon (keeps the size)
     * @param { HTMLElement } el
     */
    removeIconClasses(el) {
        const iconEl = el.querySelector(ICON_SELECTOR);
        if (iconEl) {
            for (const c of Array.from(iconEl.classList)) {
                if (/^fa-[^0-9]/.test(c)) {
                    iconEl.classList.remove(c);
                }
            }
        }
    }

    /**
     * @typedef { Object } AssociatedSocialMediaReturn
     * @property { String } [name] the name of the social media
     * @property { SocialMediaInfo } [media] the info about the social media (an entry of `socialMediaInfo`)
     */
    /**
     * Use URL parsing + extraHostnameRegex to associate a link to a social media name.
     * Works with or without protocol. On parse error returns {}.
     * @param { String } link
     * @returns { AssociatedSocialMediaReturn }
     */
    getAssociatedSocialMedia(link) {
        try {
            const url = new URL(this.addHttpsIfNeeded(link));
            if (url.protocol && !url.protocol.startsWith("http")) {
                return {}; // no mailto, etc
            }
            const hostname = url.hostname;
            for (const [name, media] of socialMediaInfo.entries()) {
                if (media.extraHostnameRegex?.test(hostname)) {
                    return { name, media };
                }
            }
            // Retrieve the domain of the given url.
            const name = hostname
                .replace(/\.co\.uk$/, ".co")
                .split(".")
                .slice(-2)[0];
            return { name, media: socialMediaInfo.get(name) };
        } catch {
            return {};
        }
    }

    /**
     * @param { String } link
     * @returns { String } the same link, prefixed with 'https://' if none is set
     */
    addHttpsIfNeeded(link) {
        // We permit every protocol (http:, https:, ftp:, mailto:,...).
        // If none is explicitly specified, we assume it is a https.
        if (link && !/^(([a-zA-Z]+):|\/)/.test(link)) {
            return `https://${link}`;
        } else {
            return link;
        }
    }

    /**
     * Reordering: identical to previous behavior
     * @param {Object} param0
     */
    reorderSocialMediaLink({ editingElement, element, elementAfter }) {
        element.remove();
        if (elementAfter) {
            elementAfter.before(element);
        } else {
            editingElement.append(element);
        }
    }

    /**
     * Create a new link element, optionally cloning an existing one.
     */
    newLinkElement(other, socialMediaName) {
        const el =
            other?.cloneNode(true) ||
            renderToFragment("website.example_social_media_link").children[0];
        this.removeSocialMediaClasses(el);
        this.removeIconClasses(el);
        el.querySelector(ICON_SELECTOR)?.classList.add(
            socialMediaInfo.get(socialMediaName)?.iconClass || "fa-pencil"
        );
        if (socialMediaName) {
            el.href = `https://www.${encodeURIComponent(socialMediaName)}.com/your-page`;
            el.classList.add(`s_social_media_${socialMediaName}`);
            el.setAttribute(
                "aria-label",
                socialMediaInfo.get(socialMediaName)?.label || defaultAriaLabel
            );
        } else {
            el.href = "https://www.example.com";
            el.setAttribute("aria-label", "example");
        }
        return el;
    }
}

export class DeleteSocialMediaLinkAction extends BuilderAction {
    static id = "deleteSocialMediaLink";
    apply({ editingElement }) {
        editingElement.remove();
    }
}
export class EditSocialMediaLinkAction extends BuilderAction {
    static id = "editSocialMediaLink";
    static dependencies = ["socialMediaOptionPlugin"];
    apply({ editingElement, params: { mainParam }, value }) {
        if (!value) {
            editingElement.remove();
            return;
        }
        const info = this.dependencies.socialMediaOptionPlugin.getAssociatedSocialMedia(value);
        const ariaLabel = info.media?.label || info.name || defaultAriaLabel;
        editingElement.setAttribute("aria-label", ariaLabel);

        this.dependencies.socialMediaOptionPlugin.removeSocialMediaClasses(editingElement);
        let iconClass;
        if (info.media) {
            editingElement.classList.add(`s_social_media_${info.name}`);
            iconClass = info.media.iconClass;
        } else if (info.name) {
            fonts.computeFonts();
            iconClass = fonts.fontIcons[0].alias
                .filter((el) => el.replace(/^fa-/, "").includes(info.name))
                .reduce((a, b) => (a.length && a.length <= b.length ? a : b), "");
        }

        if (iconClass) {
            this.dependencies.socialMediaOptionPlugin.removeIconClasses(editingElement);
            const icon = editingElement.querySelector(ICON_SELECTOR);
            if (icon) {
                icon.classList.add(iconClass);
            }
        }
        editingElement.setAttribute("href", value);
    }
}
export class AddSocialMediaLinkAction extends BuilderAction {
    static id = "addSocialMediaLink";
    static dependencies = ["socialMediaOptionPlugin"];
    apply({ editingElement }) {
        editingElement.append(
            this.dependencies.socialMediaOptionPlugin.newLinkElement(
                editingElement.querySelector(":scope > a")
            )
        );
    }
}

registry.category("website-plugins").add(SocialMediaOptionPlugin.id, SocialMediaOptionPlugin);
