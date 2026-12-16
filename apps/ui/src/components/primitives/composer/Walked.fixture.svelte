<script lang="ts">
  import Walked from "./Walked.svelte";

  let {
    on = false,
    along = false,
    held = false,
    ontake,
  }: {
    on?: boolean;
    along?: boolean;
    held?: boolean;
    ontake: () => void;
  } = $props();
</script>

<Walked {on} {along} {held} {ontake}>a row</Walked>
