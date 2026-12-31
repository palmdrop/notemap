<script lang="ts">
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import type { CommandId } from "./catalogue";
  import Publishing from "./stack.fixture.svelte";

  /** A page publishing one command, and a sheet over it publishing another, or nothing. */
  let { page, inside }: { page: CommandId; inside?: CommandId } = $props();
</script>

<Publishing id={page} />
<Sheet title="over the page" onclose={() => undefined}>
  {#if inside !== undefined}<Publishing id={inside} />{/if}
</Sheet>
