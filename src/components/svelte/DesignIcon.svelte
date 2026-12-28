<script lang="ts">
  let { name, size = 20 }: { name: string; size?: number } = $props();
</script>

<span aria-hidden="true" style:--icon={`url("/ui/${name}.svg")`} style:--size={`${size}px`}></span>

<style>
  span {
    display:inline-block;
    width:var(--size);
    height:var(--size);
    flex:none;
    background:currentColor;
    mask:var(--icon) center / contain no-repeat;
  }
</style>
