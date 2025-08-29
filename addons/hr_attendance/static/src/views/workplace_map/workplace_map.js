/*global L*/

import { Component, useEffect, useState, onWillStart } from "@odoo/owl";
import { AssetsLoadingError, loadCSS, loadJS } from '@web/core/assets';
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { _t } from "@web/core/l10n/translation";
import { standardActionServiceProps } from "@web/webclient/actions/action_service";

class WorkplaceMap extends Component {
    static template = "hr_attendance.WorkplaceMap";
    static props = { ...standardActionServiceProps };
    setup() {
        this.activeId = this.props.action?.context?.active_id;
        this.leafletMap = null;
        this.marker = null;
        this.workplaceAddress = null;
        this.selectedCoords = null;
        this.state = useState({
            hasLocation: false,
        });
        this.actionService = useService("action");
        this.notification = useService("notification");
        this.orm = useService("orm");

        onWillStart(async () => {
            try {
                await Promise.all([
                    loadJS('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'),
                    loadJS('https://unpkg.com/leaflet-control-geocoder/dist/Control.Geocoder.js'),
                    loadCSS('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'),
                    loadCSS('https://unpkg.com/leaflet-control-geocoder/dist/Control.Geocoder.css'),
                ]);
                this.locationData = await this.orm.searchRead("hr.work.location", [["id", "=", this.activeId]], ["workplace_latitude", "workplace_longitude"])
                this.workplace = this.locationData[0];
                if (this.workplace.workplace_latitude || this.workplace.workplace_longitude) {
                    this.state.hasLocation = true;
                    this.workplaceAddress = [this.workplace.workplace_latitude, this.workplace.workplace_longitude].join(",");
                    this.selectedCoords = L.latLng(this.workplace.workplace_latitude, this.workplace.workplace_longitude);
                }
                else{
                    const geo = await this.getGeoLocation();
                    if (geo.success) {
                        this.state.hasLocation = true;
                        this.workplaceAddress = [geo.latitude, geo.longitude].join(",");
                        this.selectedCoords = L.latLng(geo.latitude, geo.longitude);
                    } else {
                        this.notification.add(geo.message, { type: "warning" });
                    }
                }
            } catch (error) {
                if (!(error instanceof AssetsLoadingError)) {
                    throw error;
                }
            }
        });

        useEffect(
            () => {
                if (this.workplaceAddress) {
                    this.fetchAndCenterMap(this.workplaceAddress);
                }
            }
        );

    }

    async getPosition() {
        return new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
            });
        });
    }

    async getGeoLocation() {
        try {
            const position = await this.getPosition();
            return {
                success: true,
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
            };
        } catch (err) {
            return {
                success: false,
                message: _t("Location error: %s", err.message || err),
            };
        }
    }

    async fetchAndCenterMap(workplaceAddress){
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(workplaceAddress)}&format=jsonv2`);
        const geoData = await geoRes.json();

        if (geoData.length > 0) {
            const lat = parseFloat(geoData[0].lat);
            const lon = parseFloat(geoData[0].lon);

            this.leafletMap = L.map("workplace_map").setView([lat, lon], 15);

            L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: "&copy; <a href='http://www.openstreetmap.org/copyright'>OpenStreetMap</a>"
            }).addTo(this.leafletMap);

            this.marker = L.marker([lat, lon]).addTo(this.leafletMap).bindPopup(geoData[0].display_name).openPopup();
            this.leafletMap.on("click", (e) => {
                if (this.marker) this.leafletMap.removeLayer(this.marker);
                this.marker = L.marker(e.latlng).addTo(this.leafletMap);
                this.selectedCoords = e.latlng;
            });

            if (L.Control && L.Control.Geocoder) {
                L.Control.geocoder({
                    defaultMarkGeocode: false
                })
                .on("markgeocode", (e) => {
                    const latlng = e.geocode.center;
                    if (this.marker) this.leafletMap.removeLayer(this.marker);
                    this.marker = L.marker(latlng).addTo(this.leafletMap);
                    this.selectedCoords = latlng;
                    this.leafletMap.setView(latlng, 15);
                })
                .addTo(this.leafletMap);
            } else {
                this.notification.add(_t("Leaflet Geocoder not loaded"), { type: "danger" });
            }
        } else {
            this.notification.add(_t("Could not fetch coordinates for company address"), { type: "danger" });
        }
    }

    async saveCoords() {
        try {
            await this.orm.write("hr.work.location", [this.activeId], {
                workplace_latitude: this.selectedCoords.lat,
                workplace_longitude: this.selectedCoords.lng,
            });
            this.notification.add(_t("Location saved successfully."), { type: "success" });
            this.onClose();
        } catch (err) {
            this.notification.add(_t("Failed to save location") + err, { type: "danger" });
        }
    }

    async onClose() {
        return this.actionService.doAction({ type: "ir.actions.act_window_close" });
    }
}

registry.category("actions").add("open_workplace_location_map", WorkplaceMap);
