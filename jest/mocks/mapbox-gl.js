class Map {
  on() {}
  off() {}
  remove() {}
  resize() {}
  flyTo() {}
  easeTo() {}
  getCenter() {
    return { lat: 0, lng: 0 };
  }
  setStyle() {}
  isStyleLoaded() {
    return false;
  }
  getLayer() {
    return null;
  }
  getSource() {
    return null;
  }
  addLayer() {}
  addSource() {}
  setLayoutProperty() {}
}

class Marker {
  setLngLat() {
    return this;
  }
  addTo() {
    return this;
  }
  getLngLat() {
    return { lat: 0, lng: 0 };
  }
  on() {}
}

module.exports = {
  __esModule: true,
  default: { Map, Marker, accessToken: "" },
  Map,
  Marker,
  accessToken: "",
};
