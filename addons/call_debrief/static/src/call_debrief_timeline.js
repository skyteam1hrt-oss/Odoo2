/** @odoo-module **/

import { Component, onWillUnmount, useRef, useState, onWillStart, onWillUpdateProps } from "@odoo/owl";
import { formatTimestamp } from "./call_debrief_utils";

export class CallDebriefTimeline extends Component {
    static template = "mail.CallDebriefTimeline";
    static props = {
        totalDuration: { type: Number },
        parsedTranscript: { type: Array, optional: true },
        artifacts: { type: Array },
        onSeek: { type: Function },
        currentTime: { type: Number, optional: true },
        activeArtifact: { type: Object, optional: true },
    };

    setup() {
        this.formatTimestamp = formatTimestamp;
        this.timelineRef = useRef("timeline");
        this.isDragging = false;
        this.state = useState({
            layoutedSegments: [],
            timelineHeight: 12,
        });

        onWillStart(() => this.calculateLayout(this.props));
        onWillUpdateProps((nextProps) => this.calculateLayout(nextProps));

        onWillUnmount(() => {
            window.removeEventListener("mousemove", this.onDragMove);
            window.removeEventListener("mouseup", this.onDragEnd);
        });
    }

    calculateLayout(props) {
        const playableArtifacts = (props.artifacts || [])
            .filter(a => (a.artifact_type === 'video' || a.artifact_type === 'audio') && a.duration)
            .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

        const lanes = []; // This will store the end time of the last segment in each lane
        const layoutedSegments = [];

        for (const artifact of playableArtifacts) {
            const startTime = artifact.timestamp || 0;
            const endTime = startTime + artifact.duration;

            let assignedLane = -1;

            // Find the first available lane
            for (let i = 0; i < lanes.length; i++) {
                if (startTime >= lanes[i]) {
                    assignedLane = i;
                    break;
                }
            }

            // If no lane is available, create a new one
            if (assignedLane === -1) {
                assignedLane = lanes.length;
            }

            // Update the end time for the assigned lane
            lanes[assignedLane] = endTime;

            layoutedSegments.push({
                ...artifact,
                lane: assignedLane,
            });
        }
        this.state.layoutedSegments = layoutedSegments;
        this.state.timelineHeight = Math.max(1, lanes.length) * 14 + 6;
    }

    onDragStart(event) {
        this.isDragging = true;
        window.addEventListener("mousemove", this.onDragMove);
        window.addEventListener("mouseup", this.onDragEnd);
        this.updateSeek(event);
    }

    onDragMove = (event) => {
        if (this.isDragging) {
            this.updateSeek(event);
        }
    };

    onDragEnd = () => {
        this.isDragging = false;
        window.removeEventListener("mousemove", this.onDragMove);
        window.removeEventListener("mouseup", this.onDragEnd);
    };

    onSegmentClick(ev, artifact) {
        ev.stopPropagation(); // Prevent the mousedown on the parent from firing

        // Calculate the precise timestamp based on the click's X coordinate
        if (!this.timelineRef.el) {
            return;
        }
        const timelineRect = this.timelineRef.el.getBoundingClientRect();
        const clickX = ev.clientX - timelineRect.left;
        const timelineWidth = timelineRect.width;
        const progress = Math.max(0, Math.min(1, clickX / timelineWidth));
        const newTimestamp = progress * this.props.totalDuration;

        this.props.onSeek(newTimestamp, { play: true, artifactId: artifact.id });
    }

    updateSeek(event) {
        if (!this.timelineRef.el) {
            return;
        }
        const timelineRect = this.timelineRef.el.getBoundingClientRect();
        const clickX = event.clientX - timelineRect.left;
        const timelineWidth = timelineRect.width;
        const progress = Math.max(0, Math.min(1, clickX / timelineWidth));
        const newTimestamp = progress * this.props.totalDuration;

        this.props.onSeek(newTimestamp, { play: false });
    }

    get formattedTotalDuration() {
        const minutes = Math.floor(this.props.totalDuration / 60);
        const seconds = Math.floor(this.props.totalDuration % 60);
        return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }
}
