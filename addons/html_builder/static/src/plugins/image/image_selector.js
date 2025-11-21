import { ImageSelector } from "@html_editor/main/media/media_dialog/image_selector";

export class BuilderImageSelector extends ImageSelector {
    static mediaSpecificClasses = [
        ...this.mediaExtraClasses,
        "--box-border-top-left-radius",
        "--box-border-top-right-radius",
        "--box-border-bottom-right-radius",
        "--box-border-bottom-left-radius",
        "box-shadow",
        "width",
    ];
}
