<script lang="ts">
  import type { Component } from "svelte";

  import type { Command } from "$lib/command/command";

  import Layout from "../../routes/+layout.svelte";
  import Publishing from "./Publishing.fixture.svelte";

  /** The frame round a surface, or round nothing but what `commands` answers. */
  let {
    Surface,
    commands = () => [],
  }: { Surface?: Component; commands?: () => readonly Command[] } = $props();
</script>

<Layout>
  {#if Surface !== undefined}<Surface />{:else}<Publishing {commands} />{/if}
</Layout>
