<script lang="ts">
  import Dialog from "$components/primitives/sheets/Dialog.svelte";
  import { onDestroy, onMount, untrack } from "svelte";
  import { SvelteMap } from "svelte/reactivity";

  import { commits } from "$lib/command/keys";
  import { publish } from "$lib/command/stack.svelte";
  import { fitted } from "$lib/frame/fitted.svelte";
  import { aboutItem } from "$lib/item/excerpt";
  import { markingHidden, showingNewest, slide } from "$lib/motion/motion";
  import {
    answer,
    opened,
    question,
    type Open,
  } from "$lib/frame/leaving.svelte";
  import { receives } from "$lib/capture/receiving.svelte";
  import { caretFollows } from "$lib/input/caret";

  import HeldAttachment from "./HeldAttachment.svelte";
  import { isPicked, type Editing, type Held } from "./editing.svelte";

  /** `fills` takes the room its surface frames for it, rather than the height of the words. */
  let { editing, fills = false }: { editing: Editing; fills?: boolean } =
    $props();

  const pictures = $derived(editing.attachments.filter((held) => held.image));
  const files = $derived(editing.attachments.filter((held) => !held.image));

  /**
   * The bytes of a picked file as the browser can draw them, the client holding
   * none of them until the edit is saved. One URL per file for as long as the
   * file is held, so adding or removing one leaves every other thumbnail where
   * it is.
   */
  const previews = new SvelteMap<File, string>();

  $effect(() => {
    const held = editing.attachments;
    untrack(() => {
      const picked = held.filter(isPicked).map((each) => each.file);
      for (const file of picked) {
        if (!previews.has(file)) previews.set(file, URL.createObjectURL(file));
      }
      for (const [file, url] of previews) {
        if (picked.includes(file)) continue;
        URL.revokeObjectURL(url);
        previews.delete(file);
      }
    });
  });

  onDestroy(() => {
    for (const url of previews.values()) URL.revokeObjectURL(url);
  });

  /** Stable for as long as the thing is held, which is what the lists are keyed on. */
  function keyOf(held: Held): string | File {
    return isPicked(held) ? held.file : held.asset;
  }

  function urlOf(held: Held): string | undefined {
    return isPicked(held) ? previews.get(held.file) : held.url;
  }

  let field = $state<HTMLTextAreaElement | undefined>(undefined);

  // Drawn inside whatever surface opened it, so its `esc` is reached first. The
  // edit is held from the start: a published command can be read as the edit
  // closes, when the prop is already gone.
  const drawn = untrack(() => editing);
  publish(() => [drawn.ways.attach, drawn.ways.cancel, drawn.ways.save]);

  const self: Open = {
    about: aboutItem(untrack(() => editing.item)),
    changed: () => editing.changed,
    save: () => editing.save(),
    revert: () => editing.abandon(),
    resume: () => {
      field?.scrollIntoView({ block: "nearest" });
      field?.focus();
    },
  };

  // `autofocus` takes no focus from a control that has it, as the row's time
  // does once it is pressed.
  onMount(() => {
    if (caretFollows()) field?.focus();
  });

  onMount(() => opened(self));

  onMount(() =>
    receives({
      name: self.about,
      edit: true,
      busy: () => editing.busy,
      owns: (target) => target === field,
      take: (files) => editing.pick(files),
    }),
  );
</script>

<!-- The capture's own place, edited where it is read: the foot that saves it
     is the row's, drawn by `EditBar` in place of the actions. -->
{#if pictures.length > 0}
  <!-- Ruled off from the words only while pictures lie past the edge they share. -->
  <div
    class="flex max-h-76 flex-col overflow-y-auto border-b border-transparent transition-[border-color] duration-(--duration-short) ease-fade data-hidden-below:border-ink"
    transition:slide={{ fade: true }}
    {@attach showingNewest}
    {@attach markingHidden}
  >
    {#each pictures as held (keyOf(held))}
      <HeldAttachment
        name={held.name}
        url={urlOf(held)}
        bytes={held.bytes}
        picture
        onremove={() => editing.remove(held)}
      />
    {/each}
  </div>
{/if}

<textarea
  bind:this={field}
  bind:value={editing.text}
  {@attach fills ? undefined : fitted(() => editing.text)}
  onkeydown={(event) => {
    if (commits(event)) {
      event.preventDefault();
      void editing.save();
    }
  }}
  aria-label="What it says"
  class="block w-full resize-none rounded-control border border-rule bg-transparent p-3 outline-none {fills
    ? 'min-h-24 flex-1'
    : 'min-h-[88px]'}"></textarea>

<!-- Under the words behind the short rule, where the row being edited draws them. -->
{#if files.length > 0}
  <div class="group mt-2 flex flex-col" transition:slide={{ fade: true }}>
    <!-- The short rule spans the row while files lie past it. -->
    <div
      class="mb-1 w-12 border-t border-ink transition-[width] duration-(--duration-short) ease-fade group-has-data-hidden-above:w-full"
    ></div>
    <div
      class="flex max-h-44 flex-col overflow-y-auto"
      {@attach showingNewest}
      {@attach markingHidden}
    >
      {#each files as held (keyOf(held))}
        <HeldAttachment
          name={held.name}
          url={urlOf(held)}
          bytes={held.bytes}
          onremove={() => editing.remove(held)}
        />
      {/each}
    </div>
  </div>
{/if}

<!-- Asked wherever the row has scrolled to, so it says which capture. `esc`,
     the backdrop and a close nobody answered all stay. -->
{#if question.about === self}
  <Dialog
    title="lose your changes?"
    ways={[
      { label: "Keep editing", value: "stay" as const },
      {
        label: "Lose changes",
        value: "revert" as const,
        kind: "danger" as const,
      },
      { label: "Save", value: "save" as const, kind: "primary" as const },
    ]}
    onanswer={(choice) => void answer(choice ?? "stay")}
  >
    <span class="wrap-anywhere">Unsaved changes to {self.about}.</span>
  </Dialog>
{/if}
