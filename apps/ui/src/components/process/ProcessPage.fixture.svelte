<script lang="ts">
  import { page } from "$app/state";

  import ProcessPage from "./ProcessPage.svelte";
</script>

<ProcessPage id={page.url.pathname.slice(1)} />
