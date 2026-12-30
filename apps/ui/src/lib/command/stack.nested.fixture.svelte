<script lang="ts">
  import Fixture from "./stack.fixture.svelte";
  import type { CommandId } from "./catalogue";
  import { publish } from "./stack.svelte";

  let { id, inside }: { id: CommandId; inside: CommandId } = $props();

  publish(() => [{ id, run: () => undefined }]);
</script>

<Fixture id={inside} />
