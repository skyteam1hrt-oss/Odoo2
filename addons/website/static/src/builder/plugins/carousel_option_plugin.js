import { Plugin } from "@html_editor/plugin";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { CarouselItemHeaderMiddleButtons } from "./carousel_item_header_buttons";
import { renderToElement } from "@web/core/utils/render";
import { BuilderAction } from "@html_builder/core/builder_action";
import { withSequence } from "@html_editor/utils/resource";
import { between } from "@html_builder/utils/option_sequence";
import { WEBSITE_BACKGROUND_OPTIONS, BOX_BORDER_SHADOW } from "@website/builder/option_sequence";
import { selectElements } from "@html_editor/utils/dom_traversal";
import { BaseOptionComponent } from "@html_builder/core/utils";
import { patch } from "@web/core/utils/patch";
import { MovePlugin } from "@html_builder/core/move_plugin";
import { RemovePlugin } from "@html_builder/core/remove_plugin";
import { ClonePlugin } from "@html_builder/core/clone_plugin";

/**
 * @typedef { Object } CarouselOptionShared
 * @property { CarouselOptionPlugin['addSlide'] } addSlide
 * @property { CarouselOptionPlugin['removeSlide'] } removeSlide
 * @property { CarouselOptionPlugin['slideCarousel'] } slideCarousel
 */

export const CAROUSEL_CARDS_SEQUENCE = between(WEBSITE_BACKGROUND_OPTIONS, BOX_BORDER_SHADOW);

const carouselWrapperSelector =
    ".s_carousel_wrapper, .s_carousel_intro_wrapper, .s_carousel_cards_wrapper, .s_quotes_carousel_wrapper";
const carouselControlsSelector =
    ".carousel-control-prev, .carousel-control-next, .carousel-indicators";

const carouselItemOptionSelector =
    ".s_carousel .carousel-item, .s_quotes_carousel .carousel-item, .s_carousel_intro .carousel-item, .s_carousel_cards .carousel-item";

export class CarouselOption extends BaseOptionComponent {
    static template = "website.CarouselOption";
    static selector = "section";
    static exclude =
        ".s_carousel_intro_wrapper, .s_carousel_cards_wrapper, .s_quotes_carousel_wrapper:has(>.s_quotes_carousel_compact)";
    static applyTo = ":scope > .carousel";
}

export class CarouselBottomControllersOption extends BaseOptionComponent {
    static template = "website.CarouselBottomControllersOption";
    static selector = "section";
    static applyTo = ".s_carousel_intro, .s_quotes_carousel_compact";
}

export class CarouselCardsOption extends BaseOptionComponent {
    static template = "website.CarouselCardsOption";
    static selector = "section";
    static applyTo = ".s_carousel_cards";
}

export class CarouselLayoutOption extends BaseOptionComponent {
    static template = "website.CarouselQuotesLayoutOption";
    static selector = "section";
    static applyTo =
        'section[data-name="Quotes"] .s_quotes_carousel, section[data-name="Quotes Minimal"] .s_quotes_carousel';
}

export class CarouselOptionPlugin extends Plugin {
    static id = "carouselOption";
    static dependencies = ["clone", "builderOptions", "builderActions"];
    static shared = ["addSlide", "removeSlide", "slideCarousel"];

    /** @type {import("plugins").WebsiteResources} */
    resources = {
        builder_options: [
            CarouselOption,
            CarouselBottomControllersOption,
            withSequence(CAROUSEL_CARDS_SEQUENCE, CarouselCardsOption),
            CarouselLayoutOption,
        ],
        builder_header_middle_buttons: {
            Component: CarouselItemHeaderMiddleButtons,
            selector: carouselItemOptionSelector,
            props: {
                addSlide: (editingElement) => this.addSlide(editingElement),
                removeSlide: async (editingElement) => {
                    // Check if the slide is still in the DOM
                    // TODO: find a more general way to handle target element already removed by an option
                    if (editingElement.parentElement) {
                        await this.removeSlide(editingElement.closest(".carousel"));
                    }
                },
                applyAction: this.dependencies.builderActions.applyAction,
            },
        },
        container_title: {
            selector: carouselItemOptionSelector,
            getTitleExtraInfo: (editingElement) => this.getTitleExtraInfo(editingElement),
        },
        builder_actions: {
            AddSlideAction,
            SlideCarouselAction,
            ToggleControllersAction,
            ToggleCardImgAction,
            UpdateCarouselLayoutAction,
        },
        on_cloned_handlers: this.onCloned.bind(this),
        on_snippet_dropped_handlers: this.onSnippetDropped.bind(this),
        get_gallery_items_handlers: this.getGalleryItems.bind(this),
        reorder_items_handlers: this.reorderCarouselItems.bind(this),
        before_save_handlers: this.restoreCarousels.bind(this),
        is_unremovable_selector: carouselItemOptionSelector,
    };

    /**
     * Restores all the carousels so their first slide is the active one.
     */
    restoreCarousels(rootEl = this.editable) {
        // Set the first slide as the active one.
        for (const carouselEl of selectElements(rootEl, ".carousel")) {
            carouselEl.querySelectorAll(".carousel-item").forEach((itemEl, i) => {
                itemEl.classList.remove("next", "prev", "left", "right");
                itemEl.classList.toggle("active", i === 0);
            });
            carouselEl.querySelectorAll(".carousel-indicators > *").forEach((indicatorEl, i) => {
                indicatorEl.classList.toggle("active", i === 0);
                indicatorEl.removeAttribute("aria-current");
                if (i === 0) {
                    indicatorEl.setAttribute("aria-current", "true");
                }
            });
        }
    }

    getTitleExtraInfo(editingElement) {
        const itemEls = [...editingElement.parentElement.children];
        const activeIndex = itemEls.indexOf(editingElement);
        // Updates the slide counter.
        const updatedText = ` (${activeIndex + 1}/${itemEls.length})`;
        return updatedText;
    }

    /**
     * Adds a slide.
     *
     * @param {HTMLElement} editingElement the carousel element.
     */
    async addSlide(editingElement) {
        // Clone the active item and remove the "active" class.
        const activeItemEl = editingElement.querySelector(".carousel-item.active");
        const newItemEl = await this.dependencies.clone.cloneElement(activeItemEl, {
            activateClone: false,
        });
        // Here, there is no need to add indicators or call slide for quotes
        // carousel, since they are already handled in patched Clone plugin.
        if (
            !editingElement.classList.contains("s_quotes_carousel") ||
            editingElement.dataset.numberOfElements === "1" ||
            !newItemEl.dataset.index ||
            editingElement.dataset.scrollMode === "single"
        ) {
            newItemEl.classList.remove("active");

            // Show the controllers (now that there is always more than one item).
            const controlEls = editingElement.querySelectorAll(carouselControlsSelector);
            controlEls.forEach((controlEl) => {
                controlEl.classList.remove("d-none");
            });
            // Add the new indicator.
            const indicatorsEl = editingElement.querySelector(".carousel-indicators");
            if (indicatorsEl) {
                const newIndicatorEl = this.document.createElement("button");
                newIndicatorEl.setAttribute("data-bs-target", "#" + editingElement.id);
                newIndicatorEl.setAttribute("aria-label", _t("Carousel indicator"));
                indicatorsEl.appendChild(newIndicatorEl);
            }
            // Slide to the new item.
            await slide(
                editingElement,
                this.dependencies["builderOptions"],
                this.slideTimestamp,
                "next"
            );
        }
    }

    /**
     * Removes the current slide.
     *
     * @param {HTMLElement} editingElement the carousel element.
     */
    async removeSlide(editingElement) {
        const itemEls = [...editingElement.querySelectorAll(".carousel-item")];
        const newLength = itemEls.length - 1;
        if (newLength > 0) {
            const activeItemEl = editingElement.querySelector(".carousel-item.active");
            const activeIndicatorEl = editingElement.querySelector(
                ".carousel-indicators > .active"
            );
            // Slide to the previous item.
            await slide(
                editingElement,
                this.dependencies["builderOptions"],
                this.slideTimestamp,
                "prev"
            );

            // Remove the carousel item and the indicator.
            activeItemEl.remove();
            activeIndicatorEl && activeIndicatorEl.remove();

            // Hide the controllers if there is only one slide left.
            const controlEls = editingElement.querySelectorAll(carouselControlsSelector);
            controlEls.forEach((controlEl) =>
                controlEl.classList.toggle("d-none", newLength === 1)
            );
            updateSlideIndex(editingElement);
        }
    }

    /**
     * Slides the carousel.
     *
     * @param {HTMLElement} editingElement the carousel element.
     * @param {String} direction "prev" or "next".
     */
    async slideCarousel(editingElement, direction) {
        await slide(
            editingElement,
            this.dependencies["builderOptions"],
            this.slideTimestamp,
            direction
        );
    }

    onCloned({ cloneEl }) {
        if (cloneEl.matches(carouselWrapperSelector)) {
            this.assignUniqueID(cloneEl);
        }
    }

    onSnippetDropped({ snippetEl }) {
        if (snippetEl.matches(carouselWrapperSelector)) {
            this.assignUniqueID(snippetEl);
        }
    }

    /**
     * Creates a unique ID for the carousel and reassign data-attributes that
     * depend on it.
     *
     * @param {HTMLElement} editingElement the carousel element.
     */
    assignUniqueID(editingElement) {
        const id = "myCarousel" + Date.now();
        editingElement.querySelector(".carousel").setAttribute("id", id);
        editingElement.querySelectorAll("[data-bs-target]").forEach((el) => {
            el.setAttribute("data-bs-target", "#" + id);
        });
        editingElement.querySelectorAll("[data-bs-slide], [data-bs-slide-to]").forEach((el) => {
            if (el.hasAttribute("data-bs-target")) {
                el.setAttribute("data-bs-target", "#" + id);
            } else if (el.hasAttribute("href")) {
                el.setAttribute("href", "#" + id);
            }
        });
    }

    /**
     * Gets the carousel items to reorder.
     *
     * @param {HTMLElement} activeItemEl the current active item
     * @param {String} optionName
     * @returns {Array<HTMLElement>}
     */
    getGalleryItems(activeItemEl, optionName) {
        let itemEls = [];
        if (optionName === "Carousel") {
            const carouselEl = activeItemEl.closest(".carousel");
            itemEls = [...carouselEl.querySelectorAll(".carousel-item")];
        }
        return itemEls;
    }

    /**
     * Updates the DOM with the reordered carousel items.
     *
     * @param {HTMLElement} activeItemEl the active item
     * @param {Array<HTMLElement>} itemEls the reordered items
     * @param {String} optionName
     */
    reorderCarouselItems(activeItemEl, itemEls, optionName) {
        if (optionName === "Carousel") {
            const carouselEl = activeItemEl.closest(".carousel");
            itemEls.forEach((itemEl, index) => {
                itemEl.dataset.index = index;
            });
            const scrollMode = carouselEl.dataset.scrollMode;
            if (scrollMode === "single") {
                const activeIndex = itemEls.indexOf(activeItemEl);
                if (activeIndex > 0) {
                    // rotate array so active element becomes the first
                    const rotated = [
                        ...itemEls.slice(activeIndex),
                        ...itemEls.slice(0, activeIndex),
                    ];
                    itemEls = rotated;
                }
            } else {
                // Replace the content with the new slides.
                const carouselInnerEl = carouselEl.querySelector(".carousel-inner");
                const newCarouselInnerEl = document.createElement("div");
                newCarouselInnerEl.classList.add("carousel-inner");
                newCarouselInnerEl.append(...itemEls);
                carouselInnerEl.replaceWith(newCarouselInnerEl);
                // Update the indicators.
                const newPosition = itemEls.indexOf(activeItemEl);
                updateCarouselIndicators(carouselEl, newPosition);
            }

            // Activate the active slide.
            this.dependencies.builderOptions.setNextTarget(activeItemEl);
        }
    }
}

/**
 * Updates the carousel indicators to make the one at the given index be the
 * active one.
 *
 * @param {HTMLElement} carouselEl the carousel element
 * @param {Number} newPosition the index
 */
export function updateCarouselIndicators(carouselEl, newPosition) {
    const indicatorEls = carouselEl.querySelectorAll(".carousel-indicators > *");
    indicatorEls.forEach((indicatorEl, i) => {
        indicatorEl.classList.toggle("active", i === newPosition);
        indicatorEl.removeAttribute("aria-current");
        if (i === newPosition) {
            indicatorEl.setAttribute("aria-current", "true");
        }
    });
}
export class AddSlideAction extends BuilderAction {
    static id = "addSlide";
    static dependencies = ["carouselOption"];
    setup() {
        this.preview = false;
    }
    async apply({ editingElement }) {
        return this.dependencies.carouselOption.addSlide(editingElement);
    }
}
export class SlideCarouselAction extends BuilderAction {
    static id = "slideCarousel";
    static dependencies = ["carouselOption"];
    setup() {
        this.preview = false;
        this.withLoadingEffect = false;
    }
    async apply({ editingElement, params: { direction } }) {
        await this.dependencies.carouselOption.slideCarousel(editingElement, direction);
    }
}

export class ToggleControllersAction extends BuilderAction {
    static id = "toggleControllers";
    apply({ editingElement }) {
        const carouselEl = editingElement.closest(".carousel");
        const indicatorsEl = carouselEl.querySelector(".carousel-indicators");
        const areControllersHidden =
            carouselEl.classList.contains("s_carousel_arrows_hidden") &&
            indicatorsEl.classList.contains("s_carousel_indicators_hidden");
        carouselEl.classList.toggle("s_carousel_controllers_hidden", areControllersHidden);
    }
}
export class ToggleCardImgAction extends BuilderAction {
    static id = "toggleCardImg";
    apply({ editingElement }) {
        const carouselEl = editingElement.closest(".carousel");
        const cardEls = carouselEl.querySelectorAll(".card");
        for (const cardEl of cardEls) {
            const imageWrapperEl = renderToElement("website.s_carousel_cards.imageWrapper");
            cardEl.insertAdjacentElement("afterbegin", imageWrapperEl);
        }
    }
    clean({ editingElement: el }) {
        const carouselEl = el.closest(".carousel");
        carouselEl.querySelectorAll("figure").forEach((el) => el.remove());
    }
    isApplied({ editingElement }) {
        const carouselEl = editingElement.closest(".carousel");
        const cardImgEl = carouselEl.querySelector(".o_card_img_wrapper");
        return !!cardImgEl;
    }
}

export class UpdateCarouselLayoutAction extends BuilderAction {
    static id = "updateQuotesCarouselLayout";
    static dependencies = ["builderActions", "carouselOption"];

    apply({ editingElement, params: { scrollMode, numberOfElements } }) {
        numberOfElements ||= editingElement.dataset.numberOfElements;
        scrollMode ||= editingElement.dataset.scrollMode;
        regenerateCarouselLayout(editingElement, numberOfElements, scrollMode);
    }
}

/**
 * Update the index of each slide.
 *
 * @param {HTMLElement} editingElement the carousel element.
 */
function updateSlideIndex(editingElement) {
    editingElement.querySelectorAll(".carousel-slide").forEach((carouselSlideEl, index) => {
        carouselSlideEl.dataset.index = index;
    });
}

/**
 * Rebuilds the Quotes Carousel Snippet after a layout level changes.
 *
 * @param {HTMLElement} editingElement the carousel root element.
 * @param {string} numberOfElements the number of items per slide.
 * @param {string} scrollMode the carousel scroll mode ("single" or "all")
 */
function regenerateCarouselLayout(editingElement, numberOfElements, scrollMode) {
    const carouselInnerEl = editingElement.querySelector(".carousel-inner");
    const indicatorContainerEl = editingElement.querySelector(".indicators-container");
    const prevButtonEl = editingElement.querySelector(".carousel-control-prev");
    const nextButtonEl = editingElement.querySelector(".carousel-control-next");

    if (!carouselInnerEl) {
        return;
    }

    const layoutSize = parseInt(numberOfElements, 10) || 1;
    indicatorContainerEl?.classList.toggle("carousel-indicators", scrollMode !== "single");
    const carouselSlideEls = Array.from(editingElement.querySelectorAll(".carousel-slide"));
    carouselSlideEls.sort((a, b) => {
        const ia = parseInt(a.dataset.index, 10) || 0;
        const ib = parseInt(b.dataset.index, 10) || 0;
        return ia - ib;
    });

    const totalSlides = carouselSlideEls.length;
    const colClass = `col-lg-${12 / numberOfElements}`;

    carouselInnerEl.replaceChildren();
    indicatorContainerEl?.replaceChildren();
    editingElement.style.removeProperty("--o-carousel-item-width-percentage");
    editingElement.classList.remove("o_carousel_multi_items");

    const widthMap = {
        single: "w-100",
        oneOrTwo: "w-50",
        multi: "w-75",
    };
    const widthClass =
        numberOfElements === "1"
            ? widthMap.oneOrTwo
            : scrollMode === "single"
            ? widthMap.single
            : numberOfElements === "2"
            ? widthMap.oneOrTwo
            : widthMap.multi;

    carouselSlideEls.forEach((carouselSlideEl) => {
        const childEl = carouselSlideEl.querySelector(".s_blockquote");
        if (!childEl) {
            return;
        }
        childEl.className = [...childEl.classList]
            .map((c) => (c.startsWith("w-") ? widthClass : c))
            .join(" ");
    });

    const adjustColumnClasses = (el) => {
        el.classList.remove(...[...el.classList].filter((c) => c.startsWith("col-lg-")));
        el.classList.add(colClass);
    };

    const createIndicatorButton = (index) => {
        const btnEl = document.createElement("button");
        btnEl.type = "button";
        btnEl.dataset.bsTarget = `#${editingElement.id}`;
        btnEl.dataset.bsSlideTo = index.toString();
        btnEl.setAttribute("aria-label", _t("Carousel indicator"));
        btnEl.classList.add(index === 0 && "active");
        return btnEl;
    };

    const addIndicator = (index) => {
        if (!indicatorContainerEl) {
            return;
        }
        indicatorContainerEl.classList.toggle(
            "d-none",
            scrollMode !== "all" || numberOfElements === 1
        );
        indicatorContainerEl.appendChild(createIndicatorButton(index));
    };

    if (scrollMode === "all" && numberOfElements > 1) {
        const groups = [];
        for (let i = 0; i < carouselSlideEls.length; i += layoutSize) {
            groups.push(carouselSlideEls.slice(i, i + layoutSize));
        }

        carouselSlideEls.forEach((carouselSlideEl) =>
            carouselSlideEl.classList.remove("carousel-item", "active")
        );

        groups.forEach((group, idx) => {
            const item = document.createElement("div");
            item.className = `carousel-item ${idx === 0 ? "active" : ""}`;
            item.style.padding = "0px 1%";
            const rowEl = document.createElement("div");
            rowEl.classList.add("row");
            group.forEach((carouselSlideEl) => {
                adjustColumnClasses(carouselSlideEl);
                rowEl.appendChild(carouselSlideEl);
            });
            item.appendChild(rowEl);
            carouselInnerEl.appendChild(item);
            addIndicator(idx);
        });
    } else {
        carouselSlideEls.forEach((carouselSlideEl, idx) => {
            adjustColumnClasses(carouselSlideEl);
            carouselSlideEl.classList.add("carousel-item", idx === 0 && "active");
            carouselInnerEl.appendChild(carouselSlideEl);
            addIndicator(idx);
        });
        if (numberOfElements !== "1") {
            editingElement.classList.add("o_carousel_multi_items");
            editingElement.style.setProperty(
                "--o-carousel-item-width-percentage",
                `${100 / numberOfElements}%`
            );
        }
    }

    const hideArrows = totalSlides <= numberOfElements;
    [prevButtonEl, nextButtonEl].forEach((btn) => btn?.classList.toggle("d-none", hideArrows));
}

/**
 * Function to trigger carousel regeneration.
 *
 * @param {HTMLElement} carouselEl the carousel root element.
 */
function triggerQuotesCarouselRebuild(carouselEl) {
    if (!carouselEl) {
        return;
    }
    const slideEls = carouselEl.querySelectorAll(".carousel-item");
    const activeSlideEl = carouselEl.querySelector(".carousel-item.active");
    const oldIndex = [...slideEls].indexOf(activeSlideEl);
    updateSlideIndex(carouselEl);
    const numberOfElements = carouselEl.dataset.numberOfElements;
    const scrollMode = carouselEl.dataset.scrollMode;
    regenerateCarouselLayout(carouselEl, numberOfElements, scrollMode);
    const newSlideEls = carouselEl.querySelectorAll(".carousel-item");
    let targetIndex = oldIndex;
    if (targetIndex >= newSlideEls.length) {
        targetIndex = newSlideEls.length - 1;
    }
    if (targetIndex >= 0) {
        newSlideEls.forEach((slideEl) => slideEl.classList.remove("active"));
        newSlideEls[targetIndex].classList.add("active");

        const indicatorEls = carouselEl.querySelectorAll(".carousel-indicators > *");
        indicatorEls.forEach((el, index) => {
            const isActive = index === targetIndex;
            el.classList.toggle("active", isActive);
            isActive ? el.setAttribute("aria-current", "true") : el.removeAttribute("aria-current");
        });
    }
}

/**
 * Slides the carousel in the given direction.
 *
 * @param {String|Number} direction the direction in which to slide:
 *     - "prev": the previous slide;
 *     - "next": the next slide;
 *     - number: a slide number.
 * @param {Element} editingElement the carousel element.
 * @returns {Promise}
 */
async function slide(editingElement, builderOptions, slideTimestamp, direction) {
    editingElement.addEventListener("slide.bs.carousel", () => {
        slideTimestamp = window.performance.now();
    });

    return new Promise((resolve) => {
        editingElement.addEventListener(
            "slid.bs.carousel",
            () => {
                // slid.bs.carousel is most of the time fired too soon by
                // bootstrap since it emulates the transitionEnd with a
                // setTimeout. We wait here an extra 20% of the time before
                // retargeting edition, which should be enough...
                const slideDuration = window.performance.now() - slideTimestamp;
                setTimeout(() => {
                    // Setting the active indicator manually, as Bootstrap
                    // could not do it because the `data-bs-slide-to`
                    // attribute is not here in edit mode anymore.
                    const itemEls = editingElement.querySelectorAll(".carousel-item");
                    const activeItemEl = editingElement.querySelector(".carousel-item.active");
                    const activeIndex = [...itemEls].indexOf(activeItemEl);
                    const indicatorEls = editingElement.querySelectorAll(
                        ".carousel-indicators > *"
                    );
                    indicatorEls.forEach((el, index) => {
                        const isActive = index === activeIndex;
                        el.classList.toggle("active", isActive);
                        isActive
                            ? el.setAttribute("aria-current", "true")
                            : el.removeAttribute("aria-current");
                    });
                    // Activate the active item.
                    builderOptions.setNextTarget(activeItemEl);

                    resolve();
                }, 0.2 * slideDuration);
            },
            { once: true }
        );

        const carouselInstance = window.Carousel.getOrCreateInstance(editingElement, {
            ride: false,
            pause: true,
            keyboard: false,
        });
        if (typeof direction === "number") {
            carouselInstance.to(direction);
        } else {
            carouselInstance[direction]();
        }
    });
}

patch(MovePlugin.prototype, {
    onMoveClick(direction) {
        super.onMoveClick(direction);
        const parentEl = this.overlayTarget.parentNode;
        updateSlideIndex(parentEl);
    },
});

patch(RemovePlugin.prototype, {
    removeCurrentTarget(toRemoveEl, optionsTargetEls) {
        const carouselEl = toRemoveEl.closest(".s_quotes_carousel_wrapper .carousel");
        const nextTarget = super.removeCurrentTarget(toRemoveEl, optionsTargetEls);
        triggerQuotesCarouselRebuild(carouselEl);
        this.dependencies.builderOptions.setNextTarget(nextTarget);
        return nextTarget;
    },
});

patch(ClonePlugin.prototype, {
    async cloneElement(el, options = {}) {
        const cloneEl = await super.cloneElement(el, options);
        const carouselEl = cloneEl.closest(".s_quotes_carousel_wrapper .carousel");
        if (!carouselEl) {
            return cloneEl;
        }
        const numberOfElements = carouselEl.dataset.numberOfElements;
        const scrollMode = carouselEl.dataset.scrollMode;
        if (numberOfElements === "1" || !cloneEl.dataset.index || scrollMode === "single") {
            updateSlideIndex(carouselEl);
            return cloneEl;
        }
        triggerQuotesCarouselRebuild(carouselEl);
        const direction =
            cloneEl.dataset.index / parseInt(numberOfElements, 10) ===
            Math.floor(cloneEl.dataset.index / parseInt(numberOfElements, 10));
        direction &&
            (await slide(
                carouselEl,
                this.dependencies["builderOptions"],
                this.slideTimestamp,
                "next"
            ));
        this.dependencies.builderOptions.setNextTarget(cloneEl);
        return cloneEl;
    },
});

registry.category("website-plugins").add(CarouselOptionPlugin.id, CarouselOptionPlugin);
