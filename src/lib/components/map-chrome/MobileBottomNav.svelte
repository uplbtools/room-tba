<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AppMenu from '../status-bar/AppMenu.svelte';
	import mapIcon from '../../../assets/icons/map.svg?url';
	import plannerIcon from '../../../assets/icons/planner.svg?url';

	const links = [
		{ href: resolve('map'), label: 'Map', icon: mapIcon, routeId: '/(app)/map' },
		{
			href: resolve('map/planner'),
			label: 'Planner',
			icon: plannerIcon,
			routeId: '/(app)/map/planner'
		}
	];
	const onPlanner = $derived(page.route.id?.startsWith('/(app)/map/planner') ?? false);
</script>

<nav
	class="mobile-bottom-nav pointer-events-auto box-border grid min-h-[3.75rem] w-full grid-cols-[1fr_1fr_1fr] items-center gap-x-[0.15rem] p-[0.4rem_0.4rem_calc(0.4rem+env(safe-area-inset-bottom,0px))]"
	aria-label="Primary"
>
	{#each links as link (link.href)}
		{@const active = onPlanner === (link.routeId === '/(app)/map/planner')}
		<a
			href={link.href}
			class="mobile-bottom-nav__item m-0 flex min-h-12 min-w-0 cursor-pointer flex-col items-center justify-center gap-[0.2rem] rounded-xl border-none px-[0.1rem] py-[0.3rem] no-underline"
			class:mobile-bottom-nav__item--active={active}
			aria-current={active ? 'page' : undefined}
		>
			<img
				src={link.icon}
				alt=""
				width="24"
				height="24"
				decoding="async"
				class="h-6 w-6 opacity-[0.92]"
			/>
			<span class="max-w-full overflow-hidden text-ellipsis whitespace-nowrap">{link.label}</span>
		</a>
	{/each}
	<AppMenu />
</nav>

<style>
	.mobile-bottom-nav {
		border: none;
		border-top: 1px solid var(--theme-border, #f0eaeb);
		background: var(--theme-surface, #fff);
		box-shadow: 0 -2px 12px rgb(0 0 0 / 0.06);
	}

	.mobile-bottom-nav__item {
		background: transparent;
		color: var(--theme-text, #3a3032);
		font: inherit;
		font-size: 0.625rem;
		font-weight: 500;
		line-height: 1.1;
	}

	.mobile-bottom-nav__item--active {
		background: var(--theme-accent-soft, #feeaea);
		color: var(--theme-accent-text, #8d1437);
	}

	.mobile-bottom-nav__item--active img {
		filter: invert(14%) sepia(62%) saturate(2800%) hue-rotate(325deg) brightness(85%) contrast(95%);
	}

	:global(:root[data-theme='dark']) .mobile-bottom-nav__item img {
		filter: invert(1);
	}

	/* AppMenu ships its own chip styling for the status bar; here it has to read
     as the fifth tab, so strip the chip chrome and match .mobile-bottom-nav__item. */
	.mobile-bottom-nav :global(.app-menu) {
		display: flex;
		min-width: 0;
		justify-content: center;
		/* The wrapper is the grid cell; stretch it so the trigger can fill the same
       row box as the sibling tabs and their labels sit on one baseline. */
		align-self: stretch;
	}

	.mobile-bottom-nav :global(.app-menu__trigger) {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: 100%;
		min-width: 0;
		/* map-chrome-chip pins a fixed height; unpin it so the trigger grows to the
       same 58px as its siblings instead of sitting 10px short. */
		height: 100%;
		min-height: 3rem;
		margin: 0;
		padding: 0.3rem 0.1rem;
		border: none;
		border-radius: 0.75rem;
		background: transparent;
		box-shadow: none;
		color: var(--theme-text, #3a3032);
		font: inherit;
		font-size: 0.625rem;
		font-weight: 500;
		line-height: 1.1;
	}

	.mobile-bottom-nav :global(.app-menu__trigger svg) {
		width: 1.5rem;
		height: 1.5rem;
		opacity: 0.92;
	}

	.mobile-bottom-nav :global(.app-menu__trigger span) {
		overflow: hidden;
		max-width: 100%;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mobile-bottom-nav :global(.app-menu__trigger[aria-expanded='true']) {
		background: var(--theme-accent-soft, #feeaea);
		color: var(--theme-accent-text, #8d1437);
	}
</style>
