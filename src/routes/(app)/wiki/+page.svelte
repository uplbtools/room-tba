<script lang="ts">
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<script src="/wiki-search.js" defer></script>
</svelte:head>

<article class="wiki-article">
	<header class="article-hero">
		<h1 class="wiki-title">The campus details nobody explains</h1>
		<p class="wiki-lede">
			These guides are built from Room TBA’s schedule and campus data. Each article shows its
			evidence, who wrote it and the cases where the pattern breaks. If you spot a mistake, every
			article has a “Report a correction” link.
		</p>
	</header>

	<section aria-labelledby="articles-heading">
		<h2 id="articles-heading">Articles</h2>
		<form
			class="wiki-search mx-0 mt-(--wiki-space-sm) mb-0 max-w-(--wiki-measure) print:hidden [&[hidden]]:hidden"
			role="search"
			id="wiki-search"
			hidden
		>
			<label
				for="wiki-search-input"
				class="mb-(--wiki-space-2xs) block text-(length:--wiki-text-md)">Filter articles</label
			>
			<input
				id="wiki-search-input"
				class="min-h-11 w-full rounded-lg px-(--wiki-space-sm) py-0"
				type="search"
				placeholder="Try curfew, jeep or TBA"
				autocomplete="off"
				enterkeyhint="search"
			/>
			<p class="wiki-search__status min-h-5" role="status" aria-live="polite"></p>
		</form>
		<dl class="wiki-index" id="wiki-index">
			{#each data.articles as article}
				<div
					class="wiki-index__item mt-5 pt-[0.85rem]"
					data-search={`${article.title} ${article.kicker} ${article.blurb}`.toLowerCase()}
				>
					<dt class="text-[1.1875rem]/[1.3] font-bold">
						<a href={article.path}>{article.title}</a>
					</dt>
					<dd class="mx-0 mt-[0.35rem] mb-0">
						<p class="wiki-index__blurb">{article.blurb}</p>
						<p class="wiki-index__meta">
							{article.kicker}{#if article.lastEdited}. Updated {article.lastEdited}{/if}{#if article.authors}.
								By {article.authors}{/if}
						</p>
					</dd>
				</div>
			{/each}
		</dl>
	</section>

	<section aria-labelledby="resources-heading">
		<h2 id="resources-heading">More UPLB resources</h2>
		<ul>
			<li>
				<a href="/">Open the Room TBA map</a>
			</li>
			<li>
				<a href="https://www.uplb.tools/transparency" target="_blank" rel="noopener noreferrer">
					Transparency report</a
				>
				(where donation and sponsor money goes)
				<span aria-hidden="true">↗</span>
			</li>
			<li>
				<a href="https://guide.stimmie.dev" target="_blank" rel="noopener noreferrer">
					UPLB resources and guides</a
				> <span aria-hidden="true">↗</span>
			</li>
			<li>
				<a href="https://uplb.tools" target="_blank" rel="noopener noreferrer"> More UPLB Tools</a>
				<span aria-hidden="true">↗</span>
			</li>
		</ul>
	</section>
</article>

<style>
	.wiki-index {
		max-width: var(--wiki-measure);
		margin: 0;
	}

	.wiki-index__item {
		border-top: 1px solid var(--wiki-rule);
	}

	.wiki-index dt {
		font-family: var(--wiki-font-display);
	}

	.wiki-index__blurb {
		margin: 0;
	}

	.wiki-index__meta {
		margin: 0.35rem 0 0;
		color: var(--wiki-ink-2);
		font-size: var(--wiki-text-md);
	}

	.wiki-search label {
		color: var(--wiki-ink-2);
	}

	.wiki-search input {
		box-sizing: border-box;
		border: 1px solid var(--wiki-rule-strong);
		background: var(--wiki-paper);
		color: var(--wiki-ink);
		font: inherit;
		font-size: 1rem;
	}

	.wiki-search__status {
		margin: var(--wiki-space-2xs) 0 0;
		color: var(--wiki-ink-2);
		font-size: var(--wiki-text-md);
	}
</style>
