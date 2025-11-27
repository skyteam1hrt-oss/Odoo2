import { Interaction } from "@web/public/interaction";
import { getActiveHotkey } from "@web/core/hotkeys/hotkey_service";
import { registry } from "@web/core/registry";

import { isVisible } from "@html_editor/utils/dom_info";

export class GallerySlider extends Interaction {
    static selector = ".o_slideshow";
    dynamicContent = {
        ".carousel": {
            "t-on-slide.bs.carousel": this.onSlideCarousel,
            "t-on-slid.bs.carousel": this.onSlidCarousel,
        },
        ".carousel .carousel-indicators": {
            "t-on-click": this.onClickIndicator,
        },
        ".carousel-indicators button": {
            "t-on-pointerdown": (ev) => {
                this.prefetchImage(ev.currentTarget.dataset.bsSlideTo);
            },
            "t-on-keydown": (ev) => {
                const hotkey = getActiveHotkey(ev);
                if (["space", "enter"].includes(hotkey)) {
                    this.prefetchImage(ev.currentTarget.dataset.bsSlideTo);
                }
            },
        },
        ".carousel-control-prev": {
            "t-on-pointerdown": this.prefetchOnPrev,
            "t-on-keydown": (ev) => {
                const hotkey = getActiveHotkey(ev);
                const isRtl = this.el.closest(".o_rtl, [dir='rtl']");
                const prevKey = isRtl ? "arrowright" : "arrowleft";
                if ([prevKey, "space", "enter"].includes(hotkey)) {
                    this.prefetchOnPrev();
                }
            },
        },
    };

    setup() {
        // Compatibility with older versions of .o_slideshow
        this.snippetVersion = Number(this.el.dataset.vcss);
        this.hideOnClickIndicator = true;

        this.carouselEl = this.el.classList.contains("carousel")
            ? this.el
            : this.el.querySelector(".carousel");
        this.carouselItemEls = this.carouselEl?.querySelectorAll(".carousel-inner .carousel-item");
        this.indicatorEl = this.carouselEl?.querySelector(".carousel-indicators");
        if (this.indicatorEl) {
            if (this.snippetVersion >= 2) {
                this.btnEls = this.indicatorEl.querySelectorAll("[data-bs-slide-to]");
            } else {
                this.prevEl = this.indicatorEl.querySelector("li.o_indicators_left");
                this.nextEl = this.indicatorEl.querySelector("li.o_indicators_right");
                if (this.prevEl) {
                    this.prevEl.style.visibility = ""; // force visibility as some databases have it hidden
                }
                if (this.nextEl) {
                    this.nextEl.style.visibility = "";
                }
                this.liEls = this.indicatorEl.querySelectorAll("li[data-bs-slide-to]");

                if (this.liEls) {
                    let indicatorWidth = this.indicatorEl.getBoundingClientRect().width;
                    if (indicatorWidth === 0) {
                        // An ancestor may be hidden so we try to find it and make it
                        // visible just to take the correct width.
                        let indicatorParentEl = this.indicatorEl.parentElement;
                        while (indicatorParentEl) {
                            if (!isVisible(indicatorParentEl)) {
                                if (!indicatorParentEl.style.display) {
                                    indicatorParentEl.style.display = "block";
                                    indicatorWidth = this.indicatorEl.getBoundingClientRect().width;
                                    indicatorParentEl.style.display = "";
                                }
                                break;
                            }
                            indicatorParentEl = indicatorParentEl.parentElement;
                        }
                    }
                    this.nbPerPage =
                        Math.floor(
                            indicatorWidth /
                                (this.liEls.length > 0
                                    ? this.liEls[0].getBoundingClientRect().width
                                    : undefined)
                        ) - 3; // - navigator - 1 to leave some space
                    this.realNbPerPage = this.nbPerPage || 1;
                    this.nbPages = Math.ceil(this.liEls.length / this.realNbPerPage);
                }
            }
        }
        this.onSlidCarousel();
    }

    start() {
        if (this.carouselItemEls) {
            const firstImageEl = this.carouselItemEls.item(0).querySelector("img");
            if (firstImageEl.complete) {
                this.prefetchImage(1);
            } else {
                this.addListener(firstImageEl, "load", () => this.prefetchImage(1), { once: true });
            }
        }
    }

    destroy() {
        if (this.snippetVersion < 2) {
            if (this.prevEl) {
                this.indicatorEl.prepend(this.prevEl);
            }
            if (this.nextEl) {
                this.indicatorEl.append(this.nextEl);
            }
        }
    }

    onSlideCarousel(ev) {
        if (this.snippetVersion >= 2) {
            if (this.btnEls) {
                const nextActiveIndicatorEl = this.btnEls.item(ev.to);
                this.indicatorEl.scrollTo({
                    // Center the indicator
                    left:
                        nextActiveIndicatorEl.offsetLeft +
                        nextActiveIndicatorEl.offsetWidth / 2 -
                        this.indicatorEl.offsetWidth / 2,
                    behavior: "smooth",
                });
            }
        } else {
            if (!this.carouselEl || !this.liEls) {
                return;
            }
            this.waitForTimeout(() => {
                const itemEl = this.carouselEl.querySelector(
                    ".carousel-inner .carousel-item-prev, .carousel-inner .carousel-item-next"
                );
                if (!itemEl) {
                    return;
                }
                const index = [...itemEl.parentElement.children].indexOf(itemEl);
                for (const liEl of this.liEls) {
                    liEl.classList.remove("active");
                }
                const selectedLiEl = [...this.liEls].find(
                    (el) => el.dataset.bsSlideTo === `${index}`
                );
                selectedLiEl?.classList.add("active");
            }, 0);
        }
    }

    /**
     * @param {MouseEvent} ev
     */
    onClickIndicator(ev) {
        if (this.snippetVersion < 2) {
            // Delegate from this.indicatorEl.
            const dispatchedEl = ev.target.closest("li:not([data-bs-slide-to])");
            if (!dispatchedEl || dispatchedEl.parentElement !== this.indicatorEl) {
                return;
            }
            this.page += dispatchedEl.classList.contains("o_indicators_left") ? -1 : 1;
            this.page = Math.max(0, Math.min(this.nbPages - 1, this.page)); // should not be necessary
            window.Carousel.getOrCreateInstance(this.carouselEl).to(this.page * this.realNbPerPage);
            // We dont use hide() before the slide animation in the editor because there is a traceback
            // TO DO: fix this traceback
            if (this.hideOnClickIndicator) {
                this.hide();
            }
        }
    }

    hide() {
        if (this.snippetVersion < 2) {
            const indicatorEls = this.liEls;
            for (let i = 0; i < indicatorEls.length; i++) {
                indicatorEls[i].classList.toggle(
                    "d-none",
                    i < this.page * this.nbPerPage || i >= (this.page + 1) * this.nbPerPage
                );
            }
            if (this.prevEl) {
                if (this.page <= 0) {
                    this.prevEl.remove();
                } else {
                    this.prevEl.classList.remove("d-none");
                    this.insert(this.prevEl, this.indicatorEl, "afterbegin");
                }
            }
            if (this.nextEl) {
                if (this.page >= this.nbPages - 1) {
                    this.nextEl.remove();
                } else {
                    this.nextEl.classList.remove("d-none");
                    this.insert(this.nextEl, this.indicatorEl, "beforeend");
                }
            }
        }
    }

    onSlidCarousel() {
        if (this.snippetVersion < 2) {
            if (this.liEls) {
                const active = [...this.liEls].filter((el) => el.classList.contains("active"));
                const index = active.length ? [...this.liEls].indexOf(active[0]) : 0;
                this.page = Math.floor(index / this.realNbPerPage);
            }
            this.hide();
        }
        if (this.isReady) {
            const activeIndex = Number(this.indicatorEl.querySelector(".active").dataset.bsSlideTo);
            this.prefetchImage(activeIndex + 1);
        }
    }
    /**
     * Replace loading from `lazy` to `eager` for the given image in the gallery
     * The goal is to avoid the ugly flicker (mainly on Firefox) when the
     * carousel slides to an image, as lazy-loaded images only start loading at
     * that point.
     *
     * @param {Number} imgIndex
     */
    prefetchImage(imgIndex) {
        const imgEl = this.carouselItemEls.item(imgIndex)?.querySelector("img");
        if (imgEl && imgEl.loading !== "eager") {
            imgEl.loading = "eager";
            // We don't go through dynamicContent to be a bit faster, but we
            // need to reset the lazy loading on destroy.
            this.registerCleanup(() => {
                imgEl.loading = "lazy";
            });
        }
    }
    /**
     * Prefetch when clicking (pointerdown or keydown) on the "previous" button.
     * This gives a snappier feeling, as the actual slide happens after clicking
     * (on pointerup). We don't do it for the "next" button as this is handled
     * by default on slide.
     */
    prefetchOnPrev() {
        const activeImgIndex = Number(
            this.el.querySelector(".carousel-item.active > img").dataset.index
        );
        const lastImgIndex = this.carouselItemEls.length - 1;
        const prevIndex = activeImgIndex === 0 ? lastImgIndex : activeImgIndex - 1;
        this.prefetchImage(prevIndex);
    }
}

registry.category("public.interactions").add("website.gallery_slider", GallerySlider);
