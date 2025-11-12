/** @odoo-module **/

import { Component, useState, onWillStart, useRef, onMounted, onWillUnmount } from "@odoo/owl";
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
        this.transcriptContainerRef = useRef("transcriptContainer"); // New ref for the transcript container
        this.highlightedLineRef = null; // To keep track of the currently highlighted line
        this.state = useState({
            artifacts: [],
            currentTime: 0,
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

        onMounted(() => {
            if (this.videoPlayerRef.el) {
                this.videoPlayerRef.el.addEventListener("timeupdate", this.onTimeUpdate);
            }
        });

        onWillUnmount(() => {
            if (this.videoPlayerRef.el) {
                this.videoPlayerRef.el.removeEventListener("timeupdate", this.onTimeUpdate);
            }
        });
    }

    onTimeUpdate = (ev) => {
        this.state.currentTime = ev.target.currentTime;
        this.updateTranscriptHighlight(this.state.currentTime);
    };

    seek = (timestamp) => {
        if (this.videoPlayerRef.el) {
            this.videoPlayerRef.el.currentTime = timestamp;
        }
        this.state.currentTime = timestamp;
        this.updateTranscriptHighlight(timestamp);
    };

    updateTranscriptHighlight = (timestamp) => {
        // Find the closest transcript line
        if (this.state.parsedTranscript && this.state.parsedTranscript.length > 0) {
            let closestLine = null;
            for (const line of this.state.parsedTranscript) {
                if (line.startTime <= timestamp) {
                    closestLine = line;
                } else {
                    break; // Lines are sorted by startTime
                }
            }

            if (closestLine) {
                const lineElement = this.transcriptContainerRef.el.querySelector(
                    `[data-timestamp="${closestLine.startTime}"]`
                );

                if (lineElement) {
                    // Remove highlight from previous line
                    if (this.highlightedLineRef && this.highlightedLineRef !== lineElement) {
                        this.highlightedLineRef.classList.remove(
                            "o-CallDebrief-transcript-highlight"
                        );
                    }
                    // Add highlight to current line
                    lineElement.classList.add("o-CallDebrief-transcript-highlight");
                    this.highlightedLineRef = lineElement;

                    // Scroll into view
                    lineElement.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                    });
                }
            }
        }
    };

    onTranscriptLineClick = (line) => {
        this.seek(line.startTime);
    };

    formatTimestamp(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = Math.floor(seconds % 60);
        return `${minutes.toString().padStart(2, "0")}:${remainingSeconds
            .toString()
            .padStart(2, "0")}`;
    }
}

registry.category("fields").add("call_debrief", {
    component: CallDebrief,
});
