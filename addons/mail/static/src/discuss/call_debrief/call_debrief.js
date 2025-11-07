/** @odoo-module **/

import { Component, useState, onWillStart } from "@odoo/owl";
import { CallDebriefTimeline } from "./call_debrief_timeline";
import { parseSRT } from "./parse_srt";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { standardFieldProps } from "@web/views/fields/standard_field_props";

export class CallDebrief extends Component {
    static template = "mail.CallDebrief";
    static props = standardFieldProps;
    static components = { CallDebriefTimeline };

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
            const transcriptArtifact = this.state.artifacts.find(
                (artifact) => artifact.artifact_type === "transcript"
            );
            if (transcriptArtifact) {
                this.state.parsedTranscript = parseSRT(transcriptArtifact.transcript);
                const lastLine =
                    this.state.parsedTranscript[this.state.parsedTranscript.length - 1];
                this.state.totalDuration = lastLine ? lastLine.endTime : 0;
            }
            const videoArtifact = this.state.artifacts.find(
                (artifact) => artifact.artifact_type === "video"
            );
            if (videoArtifact && videoArtifact.duration) {
                this.state.totalDuration = Math.max(
                    this.state.totalDuration || 0,
                    videoArtifact.duration
                );
            }
        });
    }
}

registry.category("fields").add("call_debrief", {
    component: CallDebrief,
});
