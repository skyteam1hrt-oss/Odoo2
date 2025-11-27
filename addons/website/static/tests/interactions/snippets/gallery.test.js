import { startInteractions, setupInteractionWhiteList } from "@web/../tests/public/helpers";

import { describe, expect, test } from "@odoo/hoot";
import { animationFrame, click, leave, press, queryAll } from "@odoo/hoot-dom";
import { advanceTime } from "@odoo/hoot-mock";

setupInteractionWhiteList(["website.gallery", "website.base_lightbox"]);

describe.current.tags("interaction_dev");

// TODO Obtain rendering from `website.s_images_wall` template ?
const defaultGallery = `
    <div id="wrapwrap">
        <section class="s_image_gallery o_spc-small o_masonry pt24 pb24 o_colored_level o_image_popup" data-vcss="002" data-columns="3" style="overflow: hidden;" data-snippet="s_images_wall" data-name="Images Wall">
            <div class="container">
                <div class="row s_nb_column_fixed">
                    <div class="o_masonry_col o_snippet_not_selectable col-lg-4">
                        <img class="img img-fluid d-block rounded" src="/web/image/website.library_image_03" data-index="0" data-name="Image" alt="" loading="lazy" data-mimetype="image/webp" data-attachment-id="204" data-original-id="204" data-original-src="/website/static/src/img/library/library_image_03.webp" data-mimetype-before-conversion="image/webp"/>
                        <img class="img img-fluid d-block rounded" src="/web/image/website.library_image_10" data-index="3" data-name="Image" alt="" loading="lazy" data-mimetype="image/webp" data-attachment-id="211" data-original-id="211" data-original-src="/website/static/src/img/library/library_image_10.webp" data-mimetype-before-conversion="image/webp"/>
                    </div>
                    <div class="o_masonry_col o_snippet_not_selectable col-lg-4">
                        <img class="img img-fluid d-block rounded" src="/web/image/website.library_image_13" data-index="1" data-name="Image" alt="" loading="lazy" data-mimetype="image/webp" data-attachment-id="214" data-original-id="214" data-original-src="/website/static/src/img/library/library_image_13.webp" data-mimetype-before-conversion="image/webp"/>
                        <img class="img img-fluid d-block rounded" src="/web/image/website.library_image_05" data-index="4" data-name="Image" alt="" loading="lazy" data-mimetype="image/webp" data-attachment-id="206" data-original-id="206" data-original-src="/website/static/src/img/library/library_image_05.webp" data-mimetype-before-conversion="image/webp"/>
                    </div>
                    <div class="o_masonry_col o_snippet_not_selectable col-lg-4">
                        <img class="img img-fluid d-block rounded" src="/web/image/website.library_image_14" data-index="2" data-name="Image" alt="" loading="lazy" data-mimetype="image/webp" data-attachment-id="215" data-original-id="215" data-original-src="/website/static/src/img/library/library_image_14.webp" data-mimetype-before-conversion="image/webp"/>
                        <img class="img img-fluid d-block rounded" src="/web/image/website.library_image_16" data-index="5" data-name="Image" alt="" loading="lazy" data-mimetype="image/webp" data-attachment-id="217" data-original-id="217" data-original-src="/website/static/src/img/library/library_image_16.webp" data-mimetype-before-conversion="image/webp"/>
                    </div>
                </div>
            </div>
        </section>
    </div>
`;

const galleryWithCarousel = `
    <div id="wrapwrap">
        <section class="s_image_gallery o_slideshow pt24 pb24 s_image_gallery_controllers_outside s_image_gallery_controllers_outside_arrows_right s_image_gallery_indicators_dots s_image_gallery_arrows_default o_image_popup o_colored_level" data-vcss="002" data-columns="3" data-snippet="s_image_gallery" data-name="Image Gallery" contenteditable="false">
            <div class="o_container_small overflow-hidden" contenteditable="true">
               <div id="slideshow_203" class="carousel carousel-dark slide" data-bs-ride="carousel" data-bs-interval="1000">
                    <div class="carousel-inner">
                        <div class="carousel-item active" style="min-height: 460.568px;">
                            <img class="img img-fluid d-block mh-100 mw-100 mx-auto rounded object-fit-cover" src="/web/image/website.library_image_08" data-name="Image" data-index="0" alt="" data-mimetype="image/jpeg" style="">
                        </div>
                        <div class="carousel-item" style="min-height: 460.568px;">
                            <img class="img img-fluid d-block mh-100 mw-100 mx-auto rounded object-fit-cover" src="/web/image/website.library_image_03" data-name="Image" data-index="1" alt="" data-mimetype="image/webp" style="">
                        </div>
                        <div class="carousel-item" style="min-height: 460.568px;">
                            <img class="img img-fluid d-block mh-100 mw-100 mx-auto rounded object-fit-cover" src="/web/image/website.library_image_02" data-name="Image" data-index="2" alt="" data-mimetype="image/jpeg" style="">
                        </div>
                    </div>
                    <div class="o_carousel_controllers">
                        <button class="carousel-control-prev o_not_editable" data-bs-slide="prev" aria-label="Previous" title="Previous" data-bs-target="#slideshow_203" contenteditable="false">
                            <span class="carousel-control-prev-icon" aria-hidden="true"></span>
                            <span class="visually-hidden">Previous</span>
                        </button>
                        <div class="carousel-indicators">
                            <button type="button" data-bs-target="#slideshow_203" data-bs-slide-to="0" style="background-image: url(/web/image/website.library_image_08)" class="active" aria-label="Carousel indicator" aria-current="true"></button>
                            <button type="button" style="background-image: url(/web/image/website.library_image_03)" data-bs-target="#slideshow_203" data-bs-slide-to="1" aria-label="Carousel indicator"></button>
                            <button type="button" style="background-image: url(/web/image/website.library_image_02)" data-bs-target="#slideshow_203" data-bs-slide-to="2" aria-label="Carousel indicator"></button>
                        </div>
                        <button class="carousel-control-next o_not_editable" data-bs-slide="next" aria-label="Next" title="Next" data-bs-target="#slideshow_203" contenteditable="false">
                            <span class="carousel-control-next-icon" aria-hidden="true"></span>
                            <span class="visually-hidden">Next</span>
                        </button>
                    </div>
                </div>
            </div>
        </section>
    </div>
`;

async function checkLightbox({ next, previous, close }) {
    const { core } = await startInteractions(defaultGallery);
    expect(core.interactions).toHaveLength(1);
    const imgEls = queryAll("img");
    await click(imgEls[3]);
    await animationFrame();
    await advanceTime(1000);
    const lightboxEl = document.querySelector(".o_image_lightbox");
    expect(lightboxEl).not.toBe(null);

    async function checkActiveImage(expectedIndex) {
        await animationFrame();
        await advanceTime(1000);
        const lightboxActiveImgEl = lightboxEl.querySelector(".active img");
        expect(lightboxActiveImgEl).not.toBe(null);
        expect(imgEls[expectedIndex]).toHaveAttribute("src", lightboxActiveImgEl.dataset.src);
    }

    await checkActiveImage(3);
    await next(lightboxEl);
    await checkActiveImage(4);
    await next(lightboxEl);
    await checkActiveImage(5);
    await next(lightboxEl);
    await checkActiveImage(0);
    await previous(lightboxEl);
    await checkActiveImage(5);
    await previous(lightboxEl);
    await checkActiveImage(4);
    await close(lightboxEl);
    await animationFrame();
    await advanceTime(1000);
    expect(document.querySelector(".o_image_lightbox")).toBe(null);
}

test("gallery interaction opens lightbox on click, then use keyboard", async () => {
    await checkLightbox({
        close: async () => await press("Escape", { code: "Escape" }),
        next: async () => await press("ArrowRight", { code: "ArrowRight" }),
        previous: async () => await press("ArrowLeft", { code: "ArrowLeft" }),
    });
});

test("gallery interaction opens lightbox on click, then use mouse", async () => {
    await checkLightbox({
        close: async (lightboxEl) => await click(lightboxEl.querySelector(".btn-close")),
        next: async (lightboxEl) => await click(lightboxEl.querySelector(".carousel-control-next")),
        previous: async (lightboxEl) =>
            await click(lightboxEl.querySelector(".carousel-control-prev")),
    });
});

test("pause slider when lightbox is opened", async () => {
    const { core } = await startInteractions(galleryWithCarousel);
    expect(core.interactions).toHaveLength(1);
    expect(".carousel .carousel-item:nth-child(1)").toHaveClass("active");
    expect(".carousel .carousel-item:nth-child(2)").not.toHaveClass("active");
    expect(".carousel .carousel-item:nth-child(3)").not.toHaveClass("active");
    await click(".carousel .carousel-item.active img");
    await animationFrame();
    expect(".o_image_lightbox").not.toBe(null);
    // Trigger a mouseleave event to simulate the carousel's autoplay behavior
    await leave(".carousel .carousel-item.active img");
    await advanceTime(1000);
    expect(".carousel .carousel-item:nth-child(1)").toHaveClass("active");
    expect(".carousel .carousel-item:nth-child(2)").not.toHaveClass("active");
    expect(".carousel .carousel-item:nth-child(3)").not.toHaveClass("active");
});
