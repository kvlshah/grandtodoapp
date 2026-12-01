import type { StyleSpecification } from "maplibre-gl";

export type Theme = "day" | "night";

type Palette = {
  space: string;
  land: string;
  urban: string;
  park: string;
  wood: string;
  wetland: string;
  sand: string;
  water: string;
  ocean: string;
  grass: string;
  waterLine: string;
  building: string;
  buildingTop: string;
  road: string;
  roadMinor: string;
  highway: string;
  highwayCasing: string;
  rail: string;
  boundary: string;
  label: string;
  labelHalo: string;
  areaLabel: string;
  areaHalo: string;
  waterLabel: string;
};

const PALETTES: Record<Theme, Palette> = {
  day: {
    space: "#0b1d2e",
    land: "#88c2aa",
    urban: "#c8d3db",
    park: "#7fbc93",
    wood: "#7fbc93",
    wetland: "#8cc6ae",
    sand: "#efdc9c",
    water: "#4fc5e6",
    ocean: "#38b2d2",
    grass: "#a1c68e",
    waterLine: "#4ec2e2",
    building: "#b3c5da",
    buildingTop: "#a8bdd6",
    road: "#eef8f2",
    roadMinor: "#f7f9fb",
    highway: "#f7efcf",
    highwayCasing: "#e3d6a6",
    rail: "#c3cbd6",
    boundary: "#7f9db5",
    label: "#3b4b5c",
    labelHalo: "#ffffff",
    areaLabel: "#ffffff",
    areaHalo: "#2d3a4a",
    waterLabel: "#1d6f96",
  },
  night: {
    space: "#04080f",
    land: "#16303a",
    urban: "#1d2b3a",
    park: "#173c35",
    wood: "#163a31",
    wetland: "#173d3c",
    sand: "#3b3a2e",
    water: "#0a2440",
    ocean: "#08203a",
    grass: "#1a3a30",
    waterLine: "#0f3354",
    building: "#2b4562",
    buildingTop: "#35557a",
    road: "#3a5470",
    roadMinor: "#2e4660",
    highway: "#b89a4e",
    highwayCasing: "#5e4f2a",
    rail: "#3a4a5c",
    boundary: "#4d6b85",
    label: "#c3d2e2",
    labelHalo: "#0b1622",
    areaLabel: "#e9f1fa",
    areaHalo: "#05090f",
    waterLabel: "#6fb4dc",
  },
};

const FONT_REG = ["Noto Sans Regular"];
const FONT_BOLD = ["Noto Sans Bold"];
const FONT_ITALIC = ["Noto Sans Italic"];

const zoomWidth = (stops: [number, number][]) =>
  ["interpolate", ["exponential", 1.6], ["zoom"], ...stops.flat()] as unknown as number;

/**
 * Hand-built stylized map style over OpenFreeMap vector tiles (OpenMapTiles schema).
 * Free, no API key, so anyone can fork and run it.
 */
export function buildStyle(theme: Theme): StyleSpecification {
  const p = PALETTES[theme];
  return {
    version: 8,
    projection: { type: "globe" },
    sky: {
      "sky-color": theme === "day" ? "#7fcfee" : "#0a1830",
      "horizon-color": theme === "day" ? "#d8f2fb" : "#16304f",
      "fog-color": theme === "day" ? "#d8f2fb" : "#0a1830",
      "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0],
    },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": p.land } },
      {
        id: "landcover-wood",
        type: "fill",
        source: "omt",
        "source-layer": "landcover",
        filter: ["==", ["get", "class"], "wood"],
        paint: { "fill-color": p.wood, "fill-opacity": 0.7 },
      },
      {
        id: "landcover-grass",
        type: "fill",
        source: "omt",
        "source-layer": "landcover",
        filter: ["in", ["get", "class"], ["literal", ["grass", "farmland"]]],
        paint: { "fill-color": p.grass, "fill-opacity": 0.8 },
      },
      {
        id: "landcover-wetland",
        type: "fill",
        source: "omt",
        "source-layer": "landcover",
        filter: ["==", ["get", "class"], "wetland"],
        paint: { "fill-color": p.wetland, "fill-opacity": 0.8 },
      },
      {
        id: "landuse-urban",
        type: "fill",
        source: "omt",
        "source-layer": "landuse",
        filter: [
          "in",
          ["get", "class"],
          ["literal", ["residential", "suburb", "neighbourhood", "commercial", "industrial", "retail", "railway", "school", "university", "hospital", "stadium", "quarter"]],
        ],
        paint: {
          "fill-color": p.urban,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.6, 12, 1],
        },
      },
      {
        id: "landcover-sand",
        type: "fill",
        source: "omt",
        "source-layer": "landcover",
        filter: ["==", ["get", "class"], "sand"],
        paint: { "fill-color": p.sand },
      },
      {
        id: "park",
        type: "fill",
        source: "omt",
        "source-layer": "park",
        paint: { "fill-color": p.park, "fill-opacity": 0.85 },
      },
      {
        id: "aeroway",
        type: "fill",
        source: "omt",
        "source-layer": "aeroway",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": p.urban, "fill-opacity": 0.9 },
      },
      {
        id: "water",
        type: "fill",
        source: "omt",
        "source-layer": "water",
        filter: ["!=", ["get", "brunnel"], "tunnel"],
        paint: { "fill-color": ["match", ["get", "class"], "ocean", p.ocean, p.water] },
      },
      {
        id: "waterway",
        type: "line",
        source: "omt",
        "source-layer": "waterway",
        paint: {
          "line-color": p.waterLine,
          "line-width": zoomWidth([[8, 0.5], [14, 2], [18, 6]]),
        },
      },
      {
        id: "building",
        type: "fill-extrusion",
        source: "omt",
        "source-layer": "building",
        minzoom: 14,
        paint: {
          "fill-extrusion-color": p.building,
          "fill-extrusion-height": ["*", ["coalesce", ["get", "render_height"], 6], 0.7],
          "fill-extrusion-base": ["*", ["coalesce", ["get", "render_min_height"], 0], 0.7],
          "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, 0.9],
        },
      },
      {
        id: "rail",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 12,
        filter: ["==", ["get", "class"], "rail"],
        paint: {
          "line-color": p.rail,
          "line-width": zoomWidth([[12, 0.6], [18, 2.5]]),
          "line-dasharray": [3, 3],
        },
      },
      {
        id: "road-path",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 15,
        filter: ["in", ["get", "class"], ["literal", ["path", "track"]]],
        paint: {
          "line-color": p.roadMinor,
          "line-opacity": 0.7,
          "line-width": zoomWidth([[15, 0.8], [18, 2]]),
          "line-dasharray": [1, 1.5],
        },
      },
      {
        id: "road-minor",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 11,
        filter: ["in", ["get", "class"], ["literal", ["minor", "service"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.roadMinor,
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0.3, 14, 0.95],
          "line-width": zoomWidth([[11, 0.4], [14, 2.5], [18, 14]]),
        },
      },
      {
        id: "road-major",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["primary", "secondary", "tertiary"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.road,
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0.5, 11, 1],
          "line-width": zoomWidth([[7, 0.5], [12, 2.2], [14, 5], [18, 22]]),
        },
      },
      {
        id: "highway-casing",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.highwayCasing,
          "line-width": zoomWidth([[5, 0.8], [10, 3], [14, 10], [18, 34]]),
        },
      },
      {
        id: "highway",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.highway,
          "line-width": zoomWidth([[5, 0.5], [10, 2], [14, 7.5], [18, 28]]),
        },
      },
      {
        id: "boundary-country",
        type: "line",
        source: "omt",
        "source-layer": "boundary",
        filter: ["all", ["<=", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
        paint: {
          "line-color": p.boundary,
          "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.6, 8, 1.4],
          "line-dasharray": [2, 2],
          "line-opacity": 0.6,
        },
      },
      {
        id: "water-name",
        type: "symbol",
        source: "omt",
        "source-layer": "water_name",
        layout: {
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]],
          "text-font": FONT_ITALIC,
          "text-size": 12,
          "text-letter-spacing": 0.15,
        },
        paint: { "text-color": p.waterLabel, "text-halo-color": p.water, "text-halo-width": 1 },
      },
      {
        id: "road-name",
        type: "symbol",
        source: "omt",
        "source-layer": "transportation_name",
        minzoom: 15.5,
        layout: {
          "symbol-placement": "line",
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]],
          "text-font": FONT_REG,
          "text-size": 11,
        },
        paint: { "text-color": p.label, "text-halo-color": p.labelHalo, "text-halo-width": 1.4 },
      },
      {
        id: "place-area",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        minzoom: 12,
        filter: ["in", ["get", "class"], ["literal", ["suburb", "quarter", "neighbourhood"]]],
        layout: {
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]],
          "text-font": FONT_BOLD,
          "text-size": ["interpolate", ["linear"], ["zoom"], 12, 12, 14, 17, 16, 22],
          "text-max-width": 7,
          "text-letter-spacing": 0.02,
        },
        paint: {
          "text-color": p.areaLabel,
          "text-halo-color": p.areaHalo,
          "text-halo-width": 2,
          "text-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0.7, 16.5, 0.85, 17.5, 0],
        },
      },
      {
        id: "place-city",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        maxzoom: 12,
        filter: ["in", ["get", "class"], ["literal", ["city", "town"]]],
        layout: {
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]],
          "text-font": FONT_BOLD,
          "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11, 10, 15],
          "text-transform": "uppercase",
          "text-letter-spacing": 0.08,
        },
        paint: { "text-color": p.areaLabel, "text-halo-color": p.areaHalo, "text-halo-width": 2 },
      },
      {
        id: "place-country",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        maxzoom: 6,
        filter: ["==", ["get", "class"], "country"],
        layout: {
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]],
          "text-font": FONT_BOLD,
          "text-size": 12,
          "text-transform": "uppercase",
          "text-letter-spacing": 0.2,
        },
        paint: { "text-color": p.label, "text-halo-color": p.labelHalo, "text-halo-width": 1.5 },
      },
    ],
  };
}

export const SPACE_COLOR = PALETTES.day.space;
