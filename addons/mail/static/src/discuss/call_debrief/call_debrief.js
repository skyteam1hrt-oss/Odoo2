/** @odoo-module **/

import { Component, useState, onWillStart, useRef } from "@odoo/owl";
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
        this.videoPlayerRef = useRef("videoPlayer");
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
                "duration",
            ]);
            const allTranscripts = artifactsData
                .filter((a) => a.artifact_type === "transcript")
                .map((a) => a.transcript)
                .join("\n\n"); // Join multiple transcripts together, TODO need something smarter that interleave them time-wise

            if (allTranscripts) {
                this.state.hasTranscript = true;
                this.state.unifiedTranscript = allTranscripts;
                this.state.parsedTranscript = parseSRT(allTranscripts);
                const lastLine =
                    this.state.parsedTranscript[this.state.parsedTranscript.length - 1];
                this.state.totalDuration = lastLine ? lastLine.endTime : 0;
            }

            // 2. Handle Playable Media (Video takes precedence) TODO hangle multiple video/audio artifacts, load them somewhere
            const videoArtifact = artifactsData.find((a) => a.artifact_type === "video");
            const audioArtifact = artifactsData.find((a) => a.artifact_type === "audio");

            this.state.playableArtifact = videoArtifact || audioArtifact;

            if (this.state.playableArtifact) {
                const type = this.state.playableArtifact.artifact_type;
                const id = this.state.playableArtifact.id;
                this.state.playableArtifact.mediaUrl = `/web/content/discuss.call.artifact/${id}/${type}`;
                // Update total duration if playable media is longer
                if (this.state.playableArtifact.duration) {
                    this.state.totalDuration = Math.max(
                        this.state.totalDuration || 0,
                        this.state.playableArtifact.duration
                    );
                }
            }
            // Store all artifacts for the timeline component, as it needs all types (markers, etc.)
            this.state.artifacts = artifactsData;
        });
    }

    seekVideo = (timestamp) => {
        if (this.videoPlayerRef.el) {
            this.videoPlayerRef.el.currentTime = timestamp;
        }
    };
}

registry.category("fields").add("call_debrief", {
    component: CallDebrief,
});
