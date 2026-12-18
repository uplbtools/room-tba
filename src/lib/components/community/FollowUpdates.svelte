<script lang="ts">
	import { FACEBOOK_URL, INSTAGRAM_URL } from '#lib/constants/content/links/community.js';
	import CommunityPlatformLink from './CommunityPlatformLink.svelte';

	type Props = {
		/** What following actually gets them, in this surface's own words. */
		note: string;
		/** Called when either account is opened. */
		onfollow?: () => void;
	};

	const { note, onfollow }: Props = $props();
</script>

<p class="follow-updates__note text-[0.8125rem]/[1.5] text-pretty">{note}</p>
<!-- Column gap only: the 44px rows already carry the vertical rhythm. -->
<ul class="follow-updates__links flex flex-wrap items-center gap-x-4 gap-y-0">
	<li>
		<CommunityPlatformLink
			brand="facebook"
			href={FACEBOOK_URL}
			label="UPLB Tools on Facebook"
			onclick={onfollow}
		/>
	</li>
	<li>
		<CommunityPlatformLink
			brand="instagram"
			href={INSTAGRAM_URL}
			label="UPLB Tools on Instagram"
			onclick={onfollow}
		/>
	</li>
</ul>

<style>
	/* margin, padding and list-style stay here: the (legal) layout's [&_p]/[&_ul]
     variants would out-specify utilities. */
	.follow-updates__note {
		margin: 0;
		color: var(--theme-text, hsl(0, 0%, 28%));
	}

	.follow-updates__links {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Inline brand links are text-sized by default; the touch target is not. */
	.follow-updates__links :global(.community-platform-link) {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		font-size: 0.8125rem;
	}

	:global(:root[data-theme='dark']) .follow-updates__note {
		color: hsl(0, 0%, 72%);
	}

	:global(:root[data-theme='dark']) .follow-updates__links :global(.community-platform-link) {
		color: hsl(5, 65%, 76%);
	}
</style>
