<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import {
		COMMUNITY_LINKS,
		DONATE_URL,
		LEGAL_LINKS,
		UPLB_TOOLS_URL
	} from '#lib/constants/content/links/community.js';
	import {
		CAMPUS_DATA_LICENSE_SUMMARY,
		DATA_LICENSE_FAQ_PATH
	} from '#lib/constants/data-license.js';
	import { WIKI_MINUTES } from '#lib/utils/wiki-handle.js';
	import { WIKI_INDEX_PATH, WIKI_PAGES } from '#lib/utils/wiki-pages.js';
	import type { LayoutData } from './$types';
	import './wiki.css';

	const { data, children }: { data: LayoutData; children: Snippet } = $props();

	const isIndex = $derived(page.url.pathname === WIKI_INDEX_PATH);
	const crumb = $derived<string | undefined>(page.data.crumb);
	const siblings = $derived(
		[
			...WIKI_PAGES.map((entry) => ({ href: entry.path, label: entry.title })),
			{ href: '/faq', label: 'Frequently asked questions' }
		].filter((entry) => entry.href !== page.url.pathname)
	);
	const externalCommunityLinks = COMMUNITY_LINKS.filter((link) => link.href !== UPLB_TOOLS_URL);
</script>

<div class="wiki-page">
	<a class="wiki-skip" href="#wiki-content">Skip to content</a>

	<header class="wiki-masthead">
		<a class="wiki-brand" href="/wiki">
			<img
				src="/favicon.svg"
				alt=""
				width="28"
				height="28"
				decoding="async"
				class="wiki-brand__logo"
			/>
			<span class="wiki-brand__name">Room TBA</span>
			<span class="wiki-brand__label">Wiki</span>
		</a>
		<nav class="wiki-masthead__nav" aria-label="Wiki">
			<a href="/wiki" aria-current={isIndex ? 'page' : undefined}>All guides</a>
			<a href="/faq">Help &amp; FAQ</a>
			<a class="wiki-masthead__map" href="/">Open the map</a>
		</nav>
	</header>

	<div class="wiki-subbar">
		<nav class="wiki-breadcrumb" aria-label="Breadcrumb">
			<ol>
				<li><a href="/">Home</a></li>
				<li>
					{#if isIndex}
						<span aria-current="page">Wiki</span>
					{:else}
						<a href="/wiki">Wiki</a>
					{/if}
				</li>
				{#if crumb}
					<li><span aria-current="page">{crumb}</span></li>
				{/if}
			</ol>
		</nav>
		{#if !isIndex}
			<p class="wiki-readtime">{WIKI_MINUTES} min read</p>
		{/if}
	</div>

	<main id="wiki-content" tabindex="-1">
		{@render children()}
	</main>

	{#if !isIndex}
		<nav class="wiki-seealso" aria-labelledby="wiki-seealso-heading">
			<h2 id="wiki-seealso-heading">See also</h2>
			<ul>
				{#each siblings as entry (entry.href)}
					<li><a href={entry.href}>{entry.label}</a></li>
				{/each}
				<li><a href="/wiki">Wiki index</a></li>
			</ul>
		</nav>
	{/if}

	{#if data.sponsors.length > 0}
		<aside
			class="sponsor-strip mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.8125rem]"
			aria-label="Sponsors"
		>
			<span class="font-semibold">Room TBA is supported by</span>
			<span class="inline-flex flex-wrap items-center gap-x-3 gap-y-1.5">
				{#each data.sponsors as sponsor (sponsor.id)}
					<a
						href="/sponsors"
						class="sponsor-strip__sponsor inline-flex items-center gap-1.5 font-semibold no-underline [&:is(:hover,:focus-visible)_span]:underline [&:is(:hover,:focus-visible)_span]:underline-offset-2"
						title={`${sponsor.name} (see all sponsors)`}
					>
						<img
							src={sponsor.logo}
							alt={sponsor.name}
							width="24"
							height="24"
							loading="lazy"
							class="max-h-[1.5rem] max-w-[1.5rem] rounded-sm object-contain"
						/>
						<span>{sponsor.name}</span>
					</a>
				{/each}
			</span>
		</aside>
	{/if}

	<footer class="site-footer mt-10 flex flex-col gap-2.5 pt-5 text-[0.8125rem]/[1.5]">
		<nav class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5" aria-label="Site links">
			<span class="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
				<a
					class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
					href="/wiki">Wiki</a
				>
				{#each LEGAL_LINKS as link (link.href)}
					<a
						class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
						href={link.href}>{link.label}</a
					>
				{/each}
				<a
					class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
					href="/sponsors">Sponsors</a
				>
				<a
					class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
					href={DONATE_URL}>Donate</a
				>
			</span>
			<span class="site-footer__sep select-none" aria-hidden="true">/</span>
			<span class="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
				<a
					class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
					href={UPLB_TOOLS_URL}
					target="_blank"
					rel="noopener noreferrer">UPLB Tools</a
				>
				{#each externalCommunityLinks as link (link.href)}
					<a
						class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
						href={link.href}
						target="_blank"
						rel="noopener noreferrer">{link.label}</a
					>
				{/each}
			</span>
		</nav>
		<p class="m-0 max-w-[36rem]">
			Room TBA is a student-run project under
			<a
				class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
				href={UPLB_TOOLS_URL}
				target="_blank"
				rel="noopener noreferrer">UPLB Tools</a
			>. It isn't an official UPLB website.
		</p>
		<p class="m-0 max-w-[36rem]">
			{CAMPUS_DATA_LICENSE_SUMMARY}
			<a
				class="font-semibold no-underline [&:is(:hover,:focus-visible)]:underline [&:is(:hover,:focus-visible)]:underline-offset-2"
				href={DATA_LICENSE_FAQ_PATH}>Data licenses</a
			>
		</p>
	</footer>
</div>

<style>
	.sponsor-strip {
		color: var(--wiki-ink-2);
	}

	.sponsor-strip__sponsor {
		color: var(--wiki-accent);
	}

	.site-footer {
		border-top: 1px solid var(--wiki-rule);
		color: var(--wiki-ink-2);
	}

	.site-footer__sep {
		color: var(--wiki-rule-strong);
	}

	.site-footer a {
		color: var(--wiki-accent);
	}
</style>
