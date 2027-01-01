# Map UI mode matrix

Source of truth for which map chrome is visible in each mode.

| Mode                          | Search dropdown | Event banner | Events shelf | Settings / legend | Pin filters | Edit dock             | Sync UI    | Map attribution |
| ----------------------------- | --------------- | ------------ | ------------ | ----------------- | ----------- | --------------------- | ---------- | --------------- |
| Browse                        | yes             | yes          | yes          | closed default    | chip rows + App menu | hidden                | status bar | bottom band     |
| Browse (search collapsed)     | on expand       | on expand    | on expand    | closed default    | chip rows + App menu | hidden                | status bar | bottom band     |
| Edit (`mapEditStore.enabled`) | **no**          | **no**       | **no**       | closed default    | **no**      | **yes (mobile dock)** | status bar | bottom band     |
| Event placement               | **no**          | **no**       | **no**       | closed default    | **no**      | cancel dock           | status bar | bottom band     |
| Terrain active                | yes             | yes          | flyout section | Settings modal   | chip rows + App menu | hidden                | status bar | bottom band     |
| Transit active                | yes             | yes          | yes          | legend available  | chip rows + App menu | hidden                | status bar | bottom band     |
| Travel time active (#847)     | yes             | yes          | yes          | closed default    | chip rows + App menu | hidden                | status bar | bottom band     |
| Measure route active (#848)   | yes             | yes          | yes          | closed default    | chip rows + App menu | hidden                | status bar | bottom band     |
| Directions active             | From / To card | yes | yes | closed default | hidden while active | hidden | status bar | bottom band |

Contributing (`contribute/`) lives in the map panel: `HelpPage` (ways to help, and what the map still lacks), `SuggestPage` (one question about one place, opened from that place with `suggest()`), `SentPage` and `SuggestionsPage`. Adding something new keeps its own panel (`EditorAdditionModal`), because it picks a spot on the map.

Pins that stand on each other are one pin with a count (`src/lib/map-pin-groups.ts`). Tapping it zooms in until they separate, or opens the `group` page of the map panel when they share a spot. With a place open, the other pins step back to dots.

A held finger drops a pin (`DroppedPinPanel`); a right-click opens a small menu that can. `LocationNotice` says when the location is still being found or only roughly right. The map panel also carries the hotlines (`HotlineList`, shared with the modal in You) and "We can’t find this place" for dead links.

Jeepneys (`transit/`): `RouteList` (Near you, On campus, Out of town) draws every campus route at once, each with its own color and dash (`constants/transit-display.ts`). An open route (`RoutePage`) has the map to itself; an open stop (`StopPage`) brings the others back. On phones Back climbs stop, stops, route, list. Forestry boards at its terminals only, a different one each way.

Directions: the From / To card takes the search field's place on phones and tablets and sits under the top bar on web. The sheet below it holds quick choices for an empty end, then the chosen way with its steps and the other ways. Phones and tablets get Start; web gets Copy link. "Pick on the map" moves the map under a fixed pin. On the way, the banner shows the step and the sheet has one button that moves the trip on, because GPS can lag.

Implementation: `getMapChromeVisibility()` in `src/lib/map-chrome.ts`.

## Browse overview

The map opens flat and north-up. First-time visitors see the welcome card until they dismiss it; returning visitors with a class later today see the next class card, with Directions when the room has coordinates and Route for the whole day. Walking minutes appear only when the location is already known. The card steps aside during search, editing, directions and entity details. Map controls and credits use its measured height (`--overview-height`).

Map, Today and Planner are the primary tabs; You holds the theme, Final exams and Add something to the map.

| Screen | Width | Search | Card and side panel | Navigation |
| ------ | ----- | ------ | ------------------- | ---------- |
| Phone  | up to 767px | 48px pill, 16px from the edges; filters below | 12px above the bottom nav | bottom nav, 72px |
| Tablet | 768 to 1023px | 340px pill, 20px from the edge; filters beside it | 340px column under the search | bottom nav, 72px |
| Web    | 1024px and up | 400px field in the top bar | 400px column, 24px from the edge | top bar, 72px |

Filters: Explore, Class buildings, Dorms, Food & stores, Jeep & bus, More. Everything else is in More, with Help improve the map and Emergency hotlines. A filter that is on takes the row with its count and Clear, and opens a few results (`FilterResults`) with the search still up; "See all" opens the full list. Layers or tools left on the map without their panel take the row the same way ("2 layers on", Clear all).

Layers, Pin key, Map tools, Turn and tilt and More share one panel (`MapToolsFlyout`): a sheet over the bottom nav on phones, a card beside its button on wider screens (the tools sit top left). It is not modal; the map stays in use. Layers turns maroon while any layer is on. My classes is off until asked for, then shows its buildings as chosen pins and the rest as dots.

## Lists and places

Explore (`ExplorePanel`) opens the lists; each list (`CampusBrowseList`) and place (`PlaceSheetHeader`) has its own Back and X, so the search field drops its X. On phones the search and filters step aside while one is open, and a place leaves only Back and Layers on the map. "Near you", "Nearest" and walking minutes need a known location; only choosing Nearest asks for it. Cards and list rows use contributor or Commons photos, never Street View, which is billed per image.

## Browse and map-tools exclusivity

Only one browse overlay from the chip row is active at a time (except **All** pins, the neutral default):

- **Transit on** → building/dorm pin filter resets to **All** (`jeepneyStore.enableLayer` sets `buildingTypeFilter` to `"all"`). Layers owns the transit toggle.
- **Non-All pin filter selected** (Class / Admin / UP dorms / Other dorms) → transit layer + selected route/stop turn off (`BuildingTypeFilterBar.selectFilter` calls `jeepneyStore.disableLayer`).
- **Events shelf** ↔ Transit exclusivity is unchanged (`openEventsShelf` disables transit; transit active closes the events shelf).
- **All** is neutral: selecting it does not touch transit.
- Edit/terrain exclusivity via `deactivateMapModesExcept` is unchanged; Travel time (#847) and Measure route (#848) register as the `travel-time` / `measure` exclusive modes since they own map clicks.

Term-chip exclusivity: opening the term picker closes the map tools flyout (and vice versa) so top-band popovers do not stack on mobile.

## Overlay stacking (`.app-layout` tokens)

Lowest to highest:

| Layer                     | Token / value            | Surfaces                                       |
| ------------------------- | ------------------------ | ---------------------------------------------- |
| Map canvas                | `--z-map: 0`             | MapLibre canvas                                |
| Side panel                | `--z-side-panel: 2`      | MainControls drawer                            |
| Bottom chrome             | `--z-status-bar: 5`      | Status bar tray                                |
| UI shell                  | `10` (`.ui-layer`)       | Search, side panel host                        |
| Drawer-lift FABs          | `14`                     | Location button when sheet open                |
| Map tools (mobile)        | `--z-map-tools: 16`      | Map tools trigger stack (FAB + camera stack)   |
| Chrome popovers           | `--z-chrome-popover: 17` | Term picker, offline maps (portaled to `body`) |
| Edit dock / editor screen | `18`                     | Map edit toolbar                               |
| Browse modals             | `--z-modal: 100`         | Landing, schedule expand                       |
| Login / editor addition   | `--z-login-modal: 200`   | Admin login (closes browse modals on open)     |
| Toast                     | `--z-toast: 1000`        | App-layout sibling (above edit dock)           |

Portaled popovers use `use:portal` so they are not trapped in the bottom-chrome stacking context. The Map tools dialog is portaled to `.app-layout` for the same reason: mounted inside the mobile controls stack it sat under the search shell (`--z-search-elevated: 18`). Editor login closes browse modals before opening.

## Layout zones (Entry.svelte)

- **Top band:** search column (editor icon button when signed in), term selector, and event banner. Map-filter chips open Buildings, Dorms, Divisions, Units & offices, Landmarks, Services & establishments, Events, and Jeepney routes. The App Menu opens Colleges, Student organizations, and Classes. Each directory opens its own `CampusBrowseList.svelte` view in the side drawer and an entry then opens the regular entity detail view; they are not centered modals. The search suggestions dropdown is for recent searches and typed results only. **Keyboard shortcuts** are opened from the App Menu or the `?` key. Editor tools open in a modal.
- **Map face:** map canvas, `MapControlsStack`: 44px circles for Layers, My location and zoom (zoom only with a mouse). The compass appears only while the map is turned.
- **Bottom band:** unified bottom chrome tray (`.bottom-chrome` in `Entry.svelte`); attribution leading, status center, compact Map tools + Legend chips plus location/propose actions trailing; one shared surface. The Map tools chip opens `MapToolsFlyout` (`mapToolsStore`) with the travel tools; while Travel time is active its minutes legend stacks above the tray as the bottom band's first child.
- **Ephemeral:** toast and modals

MapLibre attribution is disabled on the map canvas (`attributionControl={false}`). Required basemap credits live in `MapAttribution` on the bottom band so they stay visible above the mobile detail sheet. `© OpenStreetMap` and `© MapTiler` stay visible without a click; OpenMapTiles and the longer OSM wording sit behind the info control.

## CSS anchors (on `.app-layout`)

- `--map-ui-padding`
- `--map-search-inline-pad` (mobile search bar horizontal inset; defaults with `--map-ui-padding`)
- `--search-block-height`
- `--status-bar-block-height` (measured from full `.bottom-chrome` tray)
- `--side-panel-top-inset` (search block + map padding; desktop fixed drawer top)
- `--side-panel-bottom-inset` (measured from `.bottom-chrome` top edge + `--side-panel-bottom-gap`; fixed drawer/sheet bottom; in map edit mode also adds `--edit-bar-height` + `--bottom-fab-gap` so the mobile peek tab clears the edit dock)
- `--side-panel-bottom-inset-measured` (runtime px distance from viewport bottom to status tray top; set in `Entry.svelte`)
- `--side-panel-bottom-gap` (extra clearance between drawer and status tray)
- `--drawer-peek-offset`
- `--mobile-detail-sheet-top-inset` (mobile entity detail sheet; below search app bar)
- `--map-ui-padding` is `0.375rem` horizontal on mobile (search + drawer gutter; bottom band stays edge-to-edge)
- `--mobile-detail-sheet-gap` (vertical space between measured search block and mobile detail sheet)
- Mobile detail sheet inset horizontally by `--map-ui-padding`; rounded card, not viewport-bleed
- `--bottom-fab-inset` (measured from `.bottom-chrome__actions` width + `--bottom-chrome-gap`; reserves space for edit dock right edge)
- `--bottom-chrome-gap` (gap between bottom chrome and edit dock; defaults to `--bottom-fab-gap`)
- `--bottom-fab-gap` (spacing between bottom chrome and edit dock)
- `--edit-bar-height` (measured edit dock height; non-zero when editing; set via ResizeObserver in `Map.svelte`)

Use these instead of magic `bottom` / `top` values.

## Side panel zones (MainControls drawer)

Entity detail views (`RoomResult`, `BuildingResult`, `DormResult`, etc.) use shared layout from `controls/entity-detail.css`:

| Zone       | Contents                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| Header     | Breadcrumb (optional), `PlaceSheetHeader`: title + the one close X, plain-text category, one-line facts, then Directions + one scrolling pill row |
| Body       | Browse text; editor panel expands inline when Edit is open                                           |
| Directions | Merged directions text + suggest links + Directions / Google Maps chips                              |
| Footer     | Secondary links only (e.g. classes schedule, external refs)                                          |

Do not add duplicate action rows or colored highlight boxes. See `.cursor/rules/side-panel.mdc`.

On mobile, browse and entity drawers open above the map and do not obscure the bottom navigation. Closing the drawer returns to the map.

Place sheets (building, dorm, place, room) on phones have three stops, like Google Maps: **peek** (header only: name, category, facts, Directions and the action row), **half** (about 62% of the free height) and **full**. The sheet's bottom edge sits above the bottom nav at every stop. The map camera pads by the sheet's resting top edge (`sidePanelStore.mobileSheetTop`) so the selected pin stays in the strip above it, and pin labels under the sheet are hidden by the label declutter. While a place sheet is open the search bar's X and the filter chips step aside: the sheet's own X is the one close control.

## Verification viewports

320px, 768px, desktop; browse, edit mode, map tools open, sync active.

## Motion

Functional transitions only (no decorative loops). Shared tokens on `.app-layout`: `--motion-duration-fast` (150ms), `--motion-duration-micro` (200ms), `--motion-duration-panel` (280ms), `--motion-duration-shelf` (260ms). Svelte `fly`/`slide`/`fade` helpers in `src/lib/motion.ts` zero durations when `prefers-reduced-motion: reduce`.

## Basemap palette

Campus map tiles use `public/liberty-customized.json` (OSM Liberty / MapTiler vector tiles). Eye-strain tuning lives in `src/constants/map-basemap-palette.ts` and is applied at runtime via `applyBasemapPalette()` in `Map.svelte` (also mirrored in the JSON for offline downloads). Adjust grass, water, building extrusions, and road fills there; not map chrome tokens on `.app-layout`. A full dark or muted theme would need a separate style variant and user setting.
