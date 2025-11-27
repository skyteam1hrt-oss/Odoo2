import { BaseOptionComponent } from "@html_builder/core/utils";
import { Plugin } from "@html_editor/plugin";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { BuilderAction } from "@html_builder/core/builder_action";

export class BlogPageOption extends BaseOptionComponent {
    static template = "website_blog.BlogPageOption";
    static selector = "main:has(#o_wblog_post_main)";
    static title = _t("Blog Page");
    static groups = ["website.group_website_designer"];
    static editableOnly = false;
}

export class BlogPageOptionPlugin extends Plugin {
    static id = "blogPageOption";
    /** @type {import("plugins").WebsiteResources} */
    resources = {
        builder_options: [BlogPageOption],
        builder_actions: {
            ToggleRecommendedBlogAction,
            NextArticleAction,
            RecommendedNextArticleAction,
        },
    };
}
export class ToggleRecommendedBlogAction extends BuilderAction {
    static id = "toggleRecommendedBlog";
    static dependencies = ["savePlugin"];

    getValue({ editingElement }) {
        const footerDiv = editingElement.querySelector("#o_wblog_post_footer div");
        let id = 0;

        if (footerDiv) {
            id = parseInt(footerDiv.dataset?.recommendedBlogPostId || 0);
        }

        return JSON.stringify({ id });
    }

    isApplied({ editingElement }) {
        const footerDiv = editingElement.querySelector("#o_wblog_post_footer div");
        const id = parseInt(footerDiv?.dataset?.recommendedBlogPostId || 0);
        return id > 0;
    }

    async apply({ editingElement, value, isPreviewing }) {
        if (!isPreviewing) {
            const el = editingElement.querySelector("#wrap");
            const resId = parseInt(el?.dataset?.resId || 0);
            const recommendedId = JSON.parse(value).id || false;

            if (!resId) {
                return;
            }

            await this.services.orm.write("blog.post", [resId], {
                recommended_post_id: recommendedId,
            });

            await this.dependencies.savePlugin.save();
            this.config.reloadEditor();
        }
    }
}

class NextArticleAction extends BuilderAction {
    static id = "nextArticle";
    static dependencies = ["builderActions", "savePlugin"];

    isApplied({ params }) {
        return this.dependencies.builderActions.getAction("websiteConfig").isApplied({ params });
    }
    async apply(context) {
        await this.dependencies.builderActions.getAction("websiteConfig").apply(context);

        if (context.params.views[0] === "website_blog.opt_blog_post_read_next") {
            const el = context.editingElement.querySelector("#wrap");
            await this.services.orm.write("blog.post", [parseInt(el.dataset.resId)], {
                recommended_post_id: false,
            });
            await this.dependencies.savePlugin.save();
            this.config.reloadEditor();
        }
    }
}

class RecommendedNextArticleAction extends BuilderAction {
    static id = "recommendedNextArticle";
    static dependencies = ["builderActions", "savePlugin"];

    isApplied({ editingElement, params }) {
        const footerDiv = editingElement.querySelector("#o_wblog_post_footer div");
        const id = parseInt(footerDiv?.dataset?.recommendedBlogPostId || 0);
        return id > 0
            ? this.dependencies.builderActions.getAction("websiteConfig").isApplied({ params })
            : false;
    }
    async apply(context) {
        await this.dependencies.builderActions.getAction("websiteConfig").apply(context);

        const recommendedView = "website_blog.opt_blog_post_read_next_recommended";
        if (context.params.views[0] !== recommendedView) {
            return;
        }

        const allPostIds = await this.services.orm.search("blog.post", [], {
            order: "id asc",
        });
        if (!allPostIds.length) {
            return;
        }

        const posts = await this.services.orm.read("blog.post", allPostIds, ["is_published"]);
        const publishedIds = posts.filter((p) => p.is_published).map((p) => p.id);
        const publishedSet = new Set(publishedIds);

        // Assign the next published blog post in cyclic order as the
        // recommended_post_id.
        for (let i = 0; i < allPostIds.length; i++) {
            let nextPostId = false;
            if (publishedIds.length > 1) {
                for (let j = 1; j < allPostIds.length; j++) {
                    const candidate = allPostIds[(i + j) % allPostIds.length];

                    if (publishedSet.has(candidate)) {
                        nextPostId = candidate;
                        break;
                    }
                }
            }
            await this.services.orm.write("blog.post", [allPostIds[i]], {
                recommended_post_id: nextPostId,
            });
        }

        await this.dependencies.savePlugin.save();
        this.config.reloadEditor();
    }
}

registry.category("website-plugins").add(BlogPageOptionPlugin.id, BlogPageOptionPlugin);
