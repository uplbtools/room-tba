<script lang="ts">
  import {
    CONTRIBUTOR_LICENSE_CONSENT,
    DATA_LICENSE_TERMS_PATH,
  } from "@constants/data-license";
</script>

<p class="proposal-license-note">
  {CONTRIBUTOR_LICENSE_CONSENT}
  <a href={DATA_LICENSE_TERMS_PATH}>Terms</a>
</p>

<style>
  .proposal-license-note {
    flex: 1 1 100%;
    margin: 0;
    color: var(--theme-text-muted);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
  }

  .proposal-license-note a {
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
    font-weight: 600;
    text-decoration: none;
  }

  .proposal-license-note a:hover,
  .proposal-license-note a:focus-visible {
    text-decoration: underline;
  }
</style>
