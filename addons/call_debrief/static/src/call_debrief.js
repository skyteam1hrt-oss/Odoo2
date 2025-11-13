/** @odoo-module **/

import { Component, useState, onWillStart, useRef, onMounted, onWillUnmount } from "@odoo/owl";
import { formatTimestamp } from "./call_debrief_utils";
import { CallDebriefTimeline } from "./call_debrief_timeline";
import { parseSRT } from "./parse_srt";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { standardFieldProps } from "@web/views/fields/standard_field_props";

export class CallDebrief extends Component {
    static template = "call_debrief.CallDebrief";
    static props = standardFieldProps;
    static components = { CallDebriefTimeline };

    setup() {
        this.orm = useService("orm");
        this.videoPlayerRef = useRef("videoPlayer");
        this.transcriptContainerRef = useRef("transcriptContainer"); // New ref for the transcript container
        this.highlightedLineRef = null; // To keep track of the currently highlighted line
        this.formatTimestamp = formatTimestamp; // Make utility function available to template
        this.state = useState({
            artifacts: [],
            currentTime: 0,
        });

        onWillStart(async () => {
            const artifactIds = this.props.record.data[this.props.name].currentIds;

            if (!artifactIds || !artifactIds.length) {
                return;
            }
            const modelName = this.props.record.fields[this.props.name].relation;
            const artifactsData = await this.orm.read(modelName, artifactIds, [
                "artifact_type",
                "transcript",
                "audio",
                "video",
                "marker",
                "duration",
                "timestamp", // Include timestamp for all artifacts
            ]);

            let allParsedTranscriptLines = [];
            let maxDuration = 0;

            // Process transcript artifacts
            const transcriptArtifacts = artifactsData.filter((a) => a.artifact_type === "transcript");
            for (const transcriptArtifact of transcriptArtifacts) {
                const offset = transcriptArtifact.timestamp || 0;
                const parsedLines = parseSRT(transcriptArtifact.transcript);
                for (const line of parsedLines) {
                    line.startTime += offset;
                    line.endTime += offset;
                    allParsedTranscriptLines.push(line);
                }
            }
            // Sort all transcript lines by their adjusted startTime
            this.state.parsedTranscript = allParsedTranscriptLines.sort((a, b) => a.startTime - b.startTime);
            this.state.hasTranscript = this.state.parsedTranscript.length > 0;

            // Determine total duration from all artifacts
            for (const artifact of artifactsData) {
                const start = artifact.timestamp || 0;
                const duration = artifact.duration || 0;
                maxDuration = Math.max(maxDuration, start + duration);
            }
            if (this.state.parsedTranscript.length > 0) {
                const lastTranscriptLine = this.state.parsedTranscript[this.state.parsedTranscript.length - 1];
                maxDuration = Math.max(maxDuration, lastTranscriptLine.endTime);
            }
            this.state.totalDuration = maxDuration;

            // Handle Playable Media (Video takes precedence)
            const videoArtifact = artifactsData.find((a) => a.artifact_type === "video");
            const audioArtifact = artifactsData.find((a) => a.artifact_type === "audio");

            this.state.playableArtifact = videoArtifact || audioArtifact;

            if (this.state.playableArtifact) {
                const type = this.state.playableArtifact.artifact_type;
                const id = this.state.playableArtifact.id;
                this.state.playableArtifact.mediaUrl = `/web/content/${modelName}/${id}/${type}`;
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
}

registry.category("fields").add("call_debrief", {
    component: CallDebrief,
});
