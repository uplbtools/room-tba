<script lang="ts">
  import OrgResult from "@ui/controls/OrgResult.svelte";
  import AppContextTestShell from "@test/AppContextTestShell.svelte";
  import type { AppDataContextValue } from "@lib/context";

  let { data }: { data: AppDataContextValue } = $props();
</script>

<AppContextTestShell {data}>
  <OrgResult />
</AppContextTestShell>
