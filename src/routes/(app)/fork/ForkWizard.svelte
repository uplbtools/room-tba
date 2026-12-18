<script lang="ts">
	import { onMount } from 'svelte';
	import * as maplibregl from 'maplibre-gl';
	import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
	import 'maplibre-gl/dist/maplibre-gl.css';
	import { campusMap } from '#lib/campus.config.js';
	import {
		campusSlug,
		generateCampusConfig,
		vercelDeployUrl,
		type ForkConfig
	} from '#lib/utils/fork/campus-config-template.js';
	import { copyTextToClipboard } from '#lib/utils/clipboard.js';

	// Same prod trap as Map.svelte: Vite inlines maplibre into the app chunk and
	// the GeoJSON path dies inside the worker ("f is not defined") on production
	// builds. Point maplibre at its self-contained CSP worker bundle.
	maplibregl.setWorkerUrl(maplibreWorkerUrl);

	/** Plain OSM raster style — works on any deployment, no MapTiler key. */
	const OSM_STYLE: maplibregl.StyleSpecification = {
		version: 8,
		sources: {
			osm: {
				type: 'raster',
				tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
				tileSize: 256,
				attribution:
					'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
			}
		},
		layers: [{ id: 'osm', type: 'raster', source: 'osm' }]
	};

	// ---- Map state (defaults: the upstream campus, so the page works untouched)
	let centerLng = $state(campusMap.defaultCamera.center[0]);
	let centerLat = $state(campusMap.defaultCamera.center[1]);
	let west = $state(campusMap.maxBounds[0][0]);
	let south = $state(campusMap.maxBounds[0][1]);
	let east = $state(campusMap.maxBounds[1][0]);
	let north = $state(campusMap.maxBounds[1][1]);
	let clickMode = $state<'center' | 'cornerA' | 'cornerB'>('center');
	let mapZoom = $state(campusMap.defaultCamera.zoom);

	// ---- Form state. Slug / site URL / zoom auto-fill until manually edited.
	let name = $state('');
	let slugOverride = $state<string | null>(null);
	let siteUrlOverride = $state<string | null>(null);
	let zoomOverride = $state<number | null>(null);
	let transitOverlay = $state(false);
	let transitLabel = $state('Jeepney routes');
	let terrain = $state(false);

	const slug = $derived(slugOverride ?? campusSlug(name));
	const siteUrl = $derived(siteUrlOverride ?? (slug ? `https://${slug}-room-tba.vercel.app` : ''));
	const zoom = $derived(zoomOverride ?? Math.round(mapZoom * 100) / 100);

	const errors = $derived.by(() => {
		const list: string[] = [];
		if (!name.trim()) list.push('Campus name is required.');
		if (!/^[a-z0-9][a-z0-9-]*$/.test(slug))
			list.push('Short name must be lowercase letters, digits, and dashes.');
		if (!URL.canParse(siteUrl)) list.push('Site URL must be a valid URL.');
		if (!(zoom >= 1 && zoom <= 22)) list.push('Default zoom must be 1–22.');
		if (!(west < east && south < north))
			list.push(
				'The bounds are degenerate. West must be less than east and south less than north.'
			);
		if (transitOverlay && !transitLabel.trim())
			list.push('Transit overlay label is required when the overlay is on.');
		return list;
	});

	const forkConfig = $derived<ForkConfig>({
		name: name.trim(),
		siteUrl,
		center: [centerLng, centerLat],
		bounds: [
			[west, south],
			[east, north]
		],
		defaultZoom: zoom,
		transitOverlay,
		transitLabel: transitLabel.trim(),
		terrain
	});

	const configText = $derived(generateCampusConfig(forkConfig));
	const deployUrl = $derived(vercelDeployUrl(slug));

	// ---- Map plumbing (event handlers only — no camera calls inside $effect)
	let mapContainer: HTMLDivElement | undefined = $state();
	let map: maplibregl.Map | null = null;
	let marker: maplibregl.Marker | null = null;

	function boundsGeoJson(): GeoJSON.Feature {
		return {
			type: 'Feature',
			properties: {},
			geometry: {
				type: 'Polygon',
				coordinates: [
					[
						[west, south],
						[east, south],
						[east, north],
						[west, north],
						[west, south]
					]
				]
			}
		};
	}

	function syncOverlays() {
		marker?.setLngLat([centerLng, centerLat]);
		const source = map?.getSource('fork-bounds') as maplibregl.GeoJSONSource | undefined;
		source?.setData(boundsGeoJson());
	}

	function normalizeBounds() {
		if (west > east) [west, east] = [east, west];
		if (south > north) [south, north] = [north, south];
	}

	function handleMapClick(lngLat: maplibregl.LngLat) {
		const lng = lngLat.lng;
		const lat = lngLat.lat;
		if (clickMode === 'center') {
			centerLng = lng;
			centerLat = lat;
		} else if (clickMode === 'cornerA') {
			// Do not normalize yet: corner B's click completes the rectangle and
			// normalizing halfway would swap this click into the wrong slot.
			west = lng;
			south = lat;
			clickMode = 'cornerB';
		} else {
			east = lng;
			north = lat;
			normalizeBounds();
			clickMode = 'center';
		}
		syncOverlays();
	}

	function numberInput(apply: (value: number) => void) {
		return (event: Event) => {
			const value = Number.parseFloat((event.currentTarget as HTMLInputElement).value);
			if (Number.isFinite(value)) {
				apply(value);
				syncOverlays();
			}
		};
	}

	onMount(() => {
		if (!mapContainer) return;
		const instance = new maplibregl.Map({
			container: mapContainer,
			style: OSM_STYLE,
			center: [centerLng, centerLat],
			zoom: campusMap.defaultCamera.zoom
		});
		instance.addControl(new maplibregl.NavigationControl({ showCompass: false }));
		const centerMarker = new maplibregl.Marker({
			draggable: true,
			color: '#8c231c'
		})
			.setLngLat([centerLng, centerLat])
			.addTo(instance);
		centerMarker.on('dragend', () => {
			const position = centerMarker.getLngLat();
			centerLng = position.lng;
			centerLat = position.lat;
		});
		instance.on('load', () => {
			instance.addSource('fork-bounds', {
				type: 'geojson',
				data: boundsGeoJson()
			});
			instance.addLayer({
				id: 'fork-bounds-fill',
				type: 'fill',
				source: 'fork-bounds',
				paint: { 'fill-color': '#8c231c', 'fill-opacity': 0.08 }
			});
			instance.addLayer({
				id: 'fork-bounds-line',
				type: 'line',
				source: 'fork-bounds',
				paint: {
					'line-color': '#8c231c',
					'line-width': 2,
					'line-dasharray': [2, 2]
				}
			});
		});
		instance.on('click', (event) => handleMapClick(event.lngLat));
		instance.on('moveend', () => {
			mapZoom = instance.getZoom();
		});
		map = instance;
		marker = centerMarker;
		return () => {
			instance.remove();
			map = null;
			marker = null;
		};
	});

	// ---- Copy button
	let copyStatus = $state('');
	let copyTimer: ReturnType<typeof setTimeout> | null = null;

	async function copyConfig() {
		try {
			await copyTextToClipboard(configText);
			copyStatus = 'Copied.';
		} catch {
			copyStatus = "Couldn't copy. Select the text manually.";
		}
		if (copyTimer) clearTimeout(copyTimer);
		copyTimer = setTimeout(() => {
			copyStatus = '';
		}, 2500);
	}

	const round = (value: number, places: number) => Number(value.toFixed(places));
</script>

<div class="fw grid gap-10">
	<section class="fw__section" aria-labelledby="fw-map-heading">
		<h2 id="fw-map-heading" class="m-0 mb-2 text-[1.35rem]">1. Point at your campus</h2>
		<p class="m-0 mb-4 max-w-[44rem] leading-normal">
			Pan and zoom the map to your campus. Click the map to place the campus center, then set the
			two bound corners — the app never pans outside the bounds. No mouse? The numeric fields below
			do the same thing.
		</p>

		<div
			class="mb-3 flex flex-wrap items-center gap-2"
			role="group"
			aria-label="What a map click sets"
		>
			<span class="text-[0.9rem] font-semibold">Map click sets:</span>
			<button
				type="button"
				class="fw__mode-btn cursor-pointer rounded-full px-3 py-[0.35rem] focus-visible:outline-offset-2"
				aria-pressed={clickMode === 'center'}
				onclick={() => (clickMode = 'center')}
			>
				Center
			</button>
			<button
				type="button"
				class="fw__mode-btn cursor-pointer rounded-full px-3 py-[0.35rem] focus-visible:outline-offset-2"
				aria-pressed={clickMode === 'cornerA'}
				onclick={() => (clickMode = 'cornerA')}
			>
				Bounds corner A
			</button>
			<button
				type="button"
				class="fw__mode-btn cursor-pointer rounded-full px-3 py-[0.35rem] focus-visible:outline-offset-2"
				aria-pressed={clickMode === 'cornerB'}
				onclick={() => (clickMode = 'cornerB')}
			>
				Bounds corner B
			</button>
		</div>

		<div
			class="fw__map h-[420px] w-full overflow-hidden rounded-xl [@media(max-width:640px)]:h-[320px]"
			bind:this={mapContainer}
			aria-label="Map for picking the campus center and bounds. Use the numeric fields below as the keyboard alternative."
		></div>

		<p
			class="fw__readout m-0 mb-4 max-w-[44rem] text-[0.85rem] leading-normal tabular-nums"
			aria-live="polite"
		>
			Center: {round(centerLat, 6)}, {round(centerLng, 6)} · Bounds: [{round(west, 4)}, {round(
				south,
				4
			)}] → [{round(east, 4)}, {round(north, 4)}] · Map zoom:
			{round(mapZoom, 2)}
		</p>

		<fieldset class="fw__coords m-0 mb-4 flex flex-wrap gap-x-4 gap-y-3 rounded-xl px-4 py-3">
			<legend class="px-[0.35rem] py-0 text-[0.85rem] font-semibold"
				>Center (keyboard alternative to clicking)</legend
			>
			<label class="grid gap-1 text-[0.85rem] font-semibold">
				Latitude
				<input
					type="number"
					step="any"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={centerLat}
					oninput={numberInput((v) => (centerLat = v))}
				/>
			</label>
			<label class="grid gap-1 text-[0.85rem] font-semibold">
				Longitude
				<input
					type="number"
					step="any"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={centerLng}
					oninput={numberInput((v) => (centerLng = v))}
				/>
			</label>
		</fieldset>

		<fieldset class="fw__coords m-0 mb-4 flex flex-wrap gap-x-4 gap-y-3 rounded-xl px-4 py-3">
			<legend class="px-[0.35rem] py-0 text-[0.85rem] font-semibold"
				>Bounds (west/south/east/north)</legend
			>
			<label class="grid gap-1 text-[0.85rem] font-semibold">
				West
				<input
					type="number"
					step="any"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={west}
					oninput={numberInput((v) => (west = v))}
				/>
			</label>
			<label class="grid gap-1 text-[0.85rem] font-semibold">
				South
				<input
					type="number"
					step="any"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={south}
					oninput={numberInput((v) => (south = v))}
				/>
			</label>
			<label class="grid gap-1 text-[0.85rem] font-semibold">
				East
				<input
					type="number"
					step="any"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={east}
					oninput={numberInput((v) => (east = v))}
				/>
			</label>
			<label class="grid gap-1 text-[0.85rem] font-semibold">
				North
				<input
					type="number"
					step="any"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={north}
					oninput={numberInput((v) => (north = v))}
				/>
			</label>
		</fieldset>
	</section>

	<section class="fw__section" aria-labelledby="fw-form-heading">
		<h2 id="fw-form-heading" class="m-0 mb-2 text-[1.35rem]">2. Name it</h2>

		<div class="grid max-w-[34rem] gap-4">
			<label class="grid gap-[0.3rem] text-[0.95rem] font-semibold">
				Campus name
				<input
					type="text"
					required
					placeholder="e.g. Visayas State University"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					bind:value={name}
				/>
			</label>
			<label class="grid gap-[0.3rem] text-[0.95rem] font-semibold">
				Short name (slug)
				<input
					type="text"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={slug}
					oninput={(e) => (slugOverride = e.currentTarget.value)}
				/>
				<span class="fw__hint text-[0.8rem] font-normal">
					This is filled in from the name and used as the Vercel project name.
				</span>
			</label>
			<label class="grid gap-[0.3rem] text-[0.95rem] font-semibold">
				Site URL
				<input
					type="url"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={siteUrl}
					oninput={(e) => (siteUrlOverride = e.currentTarget.value)}
				/>
				<span class="fw__hint text-[0.8rem] font-normal">
					This is where the fork will live. The Vercel default works until you have a domain.
				</span>
			</label>
			<label class="grid gap-[0.3rem] text-[0.95rem] font-semibold">
				Default zoom
				<input
					type="number"
					step="0.01"
					min="1"
					max="22"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					value={zoom}
					oninput={numberInput((v) => (zoomOverride = v))}
				/>
				<span class="fw__hint text-[0.8rem] font-normal"
					>Follows the map zoom until you edit it.</span
				>
			</label>
			<label class="flex items-center gap-2 text-[0.95rem] font-semibold">
				<input
					type="checkbox"
					class="focus-visible:outline-offset-2"
					bind:checked={transitOverlay}
				/>
				Transit overlay (campus routes drawn on the map)
			</label>
			<label class="grid gap-[0.3rem] text-[0.95rem] font-semibold">
				Transit overlay label
				<input
					type="text"
					class="rounded-lg px-[0.65rem] py-2 focus-visible:outline-offset-2"
					bind:value={transitLabel}
					disabled={!transitOverlay}
				/>
				<span class="fw__hint text-[0.8rem] font-normal">
					This is what the toggle is called in your app, for example "Jeepney routes" or "Shuttle
					lines".
				</span>
			</label>
			<label class="flex items-center gap-2 text-[0.95rem] font-semibold">
				<input type="checkbox" class="focus-visible:outline-offset-2" bind:checked={terrain} />
				3D terrain (needs a MapTiler key on your deployment)
			</label>
		</div>
	</section>

	<section class="fw__section" aria-labelledby="fw-output-heading">
		<h2 id="fw-output-heading" class="m-0 mb-2 text-[1.35rem]">3. Take your config and deploy</h2>

		{#if errors.length > 0}
			<ul
				class="fw__errors m-0 rounded-lg py-3 pr-4 pl-8"
				aria-label="Fix before the config is ready"
			>
				{#each errors as error (error)}
					<li>{error}</li>
				{/each}
			</ul>
		{:else}
			<div class="mb-3 flex flex-wrap items-center gap-3">
				<button
					type="button"
					class="fw__copy cursor-pointer rounded-lg px-4 py-2 focus-visible:outline-offset-2"
					onclick={copyConfig}
				>
					Copy config
				</button>
				<span class="fw__copy-status min-w-16 text-[0.85rem]" role="status" aria-live="polite">
					{copyStatus}
				</span>
				<a
					class="fw__deploy rounded-lg px-4 py-2 font-semibold no-underline focus-visible:outline-offset-2"
					data-testid="fork-deploy-link"
					href={deployUrl}
					target="_blank"
					rel="noopener noreferrer"
				>
					Deploy with Vercel
				</a>
			</div>
			<pre
				class="fw__config m-0 mb-6 max-h-[26rem] overflow-auto rounded-xl p-4 text-[0.8rem] leading-normal"
				data-testid="fork-config"><code class="rounded-sm px-[0.3rem] py-[0.1rem] text-[0.85em]"
					>{configText}</code
				></pre>

			<h3>Next steps</h3>
			<ol class="fw__next m-0 mt-2 max-w-[44rem] pl-5 leading-[1.6]">
				<li class="mb-[0.35rem]">
					<a
						href="https://github.com/uplbtools/room-tba/fork"
						target="_blank"
						rel="noopener noreferrer"
						class="focus-visible:outline-offset-2">Fork the repo on GitHub</a
					>.
				</li>
				<li class="mb-[0.35rem]">
					Paste the config above over <code class="rounded-sm px-[0.3rem] py-[0.1rem] text-[0.85em]"
						>src/campus.config.ts</code
					> in your fork.
				</li>
				<li class="mb-[0.35rem]">
					Seed a starter dataset with <code class="rounded-sm px-[0.3rem] py-[0.1rem] text-[0.85em]"
						>bun run seed:sample</code
					>, then import your class schedule with
					<code class="rounded-sm px-[0.3rem] py-[0.1rem] text-[0.85em]"
						>bun run import:classes-generic</code
					>.
				</li>
				<li class="mb-[0.35rem]">
					Click "Deploy with Vercel" above. It prompts for the env vars the app needs (<code
						class="rounded-sm px-[0.3rem] py-[0.1rem] text-[0.85em]">DATABASE_URL</code
					>
					and friends, see
					<code class="rounded-sm px-[0.3rem] py-[0.1rem] text-[0.85em]">.env.example</code>).
				</li>
				<li class="mb-[0.35rem]">
					Read the
					<a
						href="https://github.com/uplbtools/room-tba#fork-this-for-your-campus"
						target="_blank"
						rel="noopener noreferrer"
						class="focus-visible:outline-offset-2">README fork section</a
					>
					and the
					<a href="/wiki/fork-for-your-campus" class="focus-visible:outline-offset-2"
						>full fork guide</a
					> for the rest (data, aliases, the painful parts).
				</li>
			</ol>
		{/if}
	</section>
</div>

<style>
	.fw__mode-btn {
		border: 1px solid var(--theme-border-strong, #c9b7b4);
		background: var(--theme-surface, #fff);
		font: inherit;
		font-size: 0.9rem;
	}

	.fw__mode-btn[aria-pressed='true'] {
		border-color: var(--theme-accent-text, #8c231c);
		background: var(--theme-accent-fill, #8c231c);
		color: #fff;
	}

	.fw__mode-btn:focus-visible {
		outline: 2px solid var(--theme-accent-text, #8c231c);
	}

	.fw__map {
		border: 1px solid var(--theme-border-strong, #c9b7b4);
	}

	.fw__readout {
		color: var(--theme-text-2, #5c4a47);
	}

	.fw__coords {
		border: 1px solid var(--theme-border, #e0d5d2);
	}

	.fw input[type='text'],
	.fw input[type='url'],
	.fw input[type='number'] {
		border: 1px solid var(--theme-border-strong, #c9b7b4);
		font: inherit;
		font-weight: 400;
	}

	.fw input:focus-visible,
	.fw a:focus-visible,
	.fw button:focus-visible {
		outline: 2px solid var(--theme-accent-text, #8c231c);
	}

	.fw input:disabled {
		background: #f1ebe9;
		color: var(--theme-text-muted, #8a7a77);
	}

	.fw__hint {
		color: var(--theme-text-2, #5c4a47);
	}

	.fw__errors {
		border: 1px solid var(--theme-accent-border, #d9a29c);
		background: var(--theme-accent-soft, #fbeeec);
		color: var(--theme-accent-text, #6d1b15);
	}

	.fw__copy {
		border: 1px solid var(--theme-accent-text, #8c231c);
		background: var(--theme-surface, #fff);
		color: var(--theme-accent-text, #8c231c);
		font: inherit;
		font-weight: 600;
	}

	.fw__copy-status {
		color: #065f46;
	}

	.fw__deploy {
		background: #000;
		color: #fff;
	}

	.fw__config {
		border: 1px solid var(--theme-border, #e0d5d2);
		background: #241d1c;
		color: #f4ece9;
	}

	.fw__next code,
	.fw__section code {
		background: #f1ebe9;
	}
</style>
