/** @odoo-module **/

import { Component, useState, onWillStart } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { standardFieldProps } from "@web/views/fields/standard_field_props";

export class CallDebrief extends Component {
    static template = "mail.CallDebrief";
    static props = standardFieldProps;

    setup() {
        this.orm = useService("orm");
        this.state = useState({
            artifacts: [],
        });

        onWillStart(async () => {
            const artifactIds = this.props.record.data[this.props.name].currentIds;

            if (!artifactIds || !artifactIds.length) {
                return;
            }
            const artifactsData = await this.orm.read("discuss.call.artifact", artifactIds, [
                "artifact_type",
                "transcript",
                "audio",
                "video",
                "marker",
            ]);
            this.state.artifacts = artifactsData.map((artifact) => {
                if (artifact.artifact_type === "video") {
                    return {
                        ...artifact,
                        videoUrl: `/web/content/discuss.call.artifact/${artifact.id}/video`,
                    };
                }
                return artifact;
            });
        });
    }
}

registry.category("fields").add("call_debrief", {
    component: CallDebrief,
});
