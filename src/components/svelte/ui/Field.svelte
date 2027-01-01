<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";

  /** A labelled text box; more than one row makes it a taller one. */
  type Props = Omit<HTMLInputAttributes, "value"> & {
    label: string;
    value: string;
    rows?: number;
  };

  let { label, value = $bindable(), rows, ...rest }: Props = $props();
</script>

<label>
  {label}
  {#if rows}
    <textarea
      {rows}
      placeholder={rest.placeholder}
      maxlength={rest.maxlength}
      required={rest.required}
      bind:value></textarea>
  {:else}
    <input {...rest} bind:value />
  {/if}
</label>

<style>
  label {
    display: grid;
    gap: 0.375rem;
    min-width: 0;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  input,
  textarea {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: 3rem;
    padding: 0.75rem 0.875rem;
    border: 1px solid var(--theme-control-line, var(--theme-text-muted));
    border-radius: var(--radius-xl);
    background: var(--theme-surface);
    color: var(--theme-text);
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.4;
  }

  textarea {
    resize: vertical;
  }

  ::placeholder {
    color: var(--theme-text-muted);
    opacity: 1;
  }

  input:focus-visible,
  textarea:focus-visible {
    outline: 3px solid var(--theme-focus);
  }
</style>
