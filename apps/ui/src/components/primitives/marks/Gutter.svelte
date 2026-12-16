<script lang="ts">
  /**
   * Which row is marked and which the keys are on, while rows are being
   * marked. It draws nothing and takes no width: the row tints itself when
   * marked and rules its edge where the keys are.
   */
  let {
    marked = false,
    cursor = false,
  }: {
    marked?: boolean;
    cursor?: boolean;
  } = $props();
</script>

{#if marked || cursor}
  <span
    data-gutter={marked ? "marked" : "cursor"}
    data-cursor={cursor ? "" : undefined}
    aria-hidden="true"
    class="pointer-events-none absolute inset-0"
  ></span>
{/if}
