import { DynamicSnippet } from "@website/snippets/s_dynamic_snippet/dynamic_snippet";
import { registry } from "@web/core/registry";

import { utils as uiUtils } from "@web/core/ui/ui_service";

export class DynamicSnippetCarousel extends DynamicSnippet {
    static selector = ".s_dynamic_snippet_carousel";
    dynamicContent = {
        ...this.dynamicContent,
        _root: {
            ...this.dynamicContent._root,
            "t-on-slide.bs.carousel": (ev) => this.onSlide(ev),
            "t-on-slid.bs.carousel": () => this.togglePrevButton(),
        },
    };

    setup() {
        super.setup();
        this.templateKey = "website.s_dynamic_snippet.carousel";
        this.offset = 0;
        this.chunkSize = 16;
        this.totalToFetch = 0;
        this.hasMore = true;
        this.fetchedData = [];
        this.holder = this.el.querySelector(".s_dynamic_content_holder");
        this.content = this.el.querySelector(".s_dynamic_snippet_content");
    }

    async willStart() {
        this.totalToFetch = parseInt(this.el.dataset.numberOfRecords) || 0;
        await super.willStart();
    }

    start() {
        super.start();
        this.carouselEl = this.el.querySelector(".carousel");
        this.togglePrevButton();
    }

    /**
     *
     * @returns {number} The index of the slide containing the "active" class.
     */
    getActiveSlideIndex() {
        const slides = this.carouselEl.querySelectorAll(".carousel-item");
        return [...slides].findIndex((s) => s.classList.contains("active"));
    }

    /**
     * Called on slide event. Detects if last slide is reached and
     * load more data if available.
     */
    async onSlide(ev) {
        const slides = this.carouselEl.querySelectorAll(".carousel-item");
        const index = this.getActiveSlideIndex();
        if (this.hasMore && index === slides.length - 1) {
            ev.preventDefault();
            await this.fetchData();
            const carouselInstance = window.Carousel.getOrCreateInstance(this.carouselEl);
            carouselInstance.next();
        }
    }

    /**
     * Show/hide the "Previous" arrow.
     *
     * Prevents users from navigating back from the first slide,
     * since lazy loading only adds slides when moving forward.
     */
    togglePrevButton() {
        const prev = this.el.querySelector(".carousel-control-prev");
        if (!this.carouselEl || !prev) {
            return;
        }
        const index = this.getActiveSlideIndex();
        prev.classList.toggle("d-none", this.hasMore && index === 0);
    }

    getRpcParameters() {
        return {
            ...super.getRpcParameters(),
            limit: this.limit,
            offset: this.offset,
        };
    }

    async fetchData() {
        if (!this.hasMore) {
            return;
        }
        const remaining = this.totalToFetch - this.data.length;
        this.limit = Math.min(this.chunkSize, remaining);
        if (this.limit <= 0) {
            this.hasMore = false;
            return;
        }
        // show loading effect
        this.content.classList.add("d-none");
        this.holder.classList.remove("d-none");
        await super.fetchData();
        const fragments = this.data;
        this.fetchedData.push(...fragments);
        this.data = this.fetchedData;
        this.offset += this.limit;
        this.hasMore = this.data.length < this.totalToFetch && fragments.length === this.limit;
        if (this.carouselEl) {
            await this.appendNewSlides();
        }
        // hide loading effect
        this.holder.classList.add("d-none");
        this.content.classList.remove("d-none");
    }

    async appendNewSlides() {
        this.prepareContent();
        const newInner = this.renderedContentNode.querySelector(".carousel-inner");
        const oldInner = this.carouselEl.querySelector(".carousel-inner");
        if (newInner && oldInner) {
            const prevCount = oldInner.children.length;
            const newSlides = [...newInner.children].slice(prevCount);
            for (const slide of newSlides) {
                oldInner.appendChild(slide);
            }
        }
    }

    getQWebRenderOptions() {
        const scrollMode = this.el.classList.contains("o_carousel_multi_items") ? "single" : "all";
        return Object.assign(super.getQWebRenderOptions(...arguments), {
            interval: parseInt(this.el.dataset.carouselInterval),
            rowPerSlide: parseInt(uiUtils.isSmall() ? 1 : this.el.dataset.rowPerSlide || 1),
            arrowPosition: this.el.dataset.arrowPosition || "",
            scrollMode: scrollMode,
        });
    }
}

registry
    .category("public.interactions")
    .add("website.dynamic_snippet_carousel", DynamicSnippetCarousel);
