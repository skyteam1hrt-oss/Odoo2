/** @odoo-module **/

import { Component } from "@odoo/owl";

export class CallDebriefTimeline extends Component {
    static template = "mail.CallDebriefTimeline";
    static props = {
        totalDuration: { type: Number },
        parsedTranscript: { type: Array, optional: true },
        artifacts: { type: Array },
        onSeek: { type: Function },
        currentTime: { type: Number, optional: true },
    };

    onClickTimeline(event) {
        const timelineWidth = event.currentTarget.offsetWidth;
        const clickX = event.offsetX;
        const newTimestamp = (clickX / timelineWidth) * this.props.totalDuration;
        this.props.onSeek(newTimestamp);
    }

    get formattedTotalDuration() {
        const minutes = Math.floor(this.props.totalDuration / 60);
        const seconds = Math.floor(this.props.totalDuration % 60);
        return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }
}
