<script lang="ts">
  import { tick } from "svelte";
  import type { Job } from "../data/jobs";
  import { closeModalDialog, restoreDialogTrigger, showModalDialog } from "../lib/modalDialog";
  import { locate } from "../lib/flight/route";
  import "../styles/detail-modal.css";

  let { items }: { items: Job[] } = $props();
  let active = $state<number | null>(null);
  let job = $derived(active === null ? undefined : items[active]);
  let dialog: HTMLDialogElement;
  let trigger: HTMLButtonElement;

  function visit(index: number) {
    const detail = { index, point: locate(items[index].location) };
    document.dispatchEvent(new CustomEvent("visit-job", { detail }));
  }

  async function openDetails(index: number, element: HTMLButtonElement) {
    trigger = element;
    active = index;
    visit(index);
    await tick();
    showModalDialog(dialog);
  }

  function onClose() {
    active = null;
    restoreDialogTrigger(trigger);
  }

  function focusWhenScrollable(element: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (element.scrollHeight > element.clientHeight) element.tabIndex = 0;
      else element.removeAttribute("tabindex");
    });
    observer.observe(element);
    return { destroy: () => observer.disconnect() };
  }
</script>

<ol class="timeline">
  {#each items as item, i}
    <li>
      <button
        class="role"
        type="button"
        aria-haspopup="dialog"
        data-site={item.location}
        onpointerenter={(event) => {
          if (event.pointerType !== "touch") visit(i);
        }}
        onfocus={() => visit(i)}
        onclick={(event) => openDetails(i, event.currentTarget)}
      >
        <span class="company">{item.card?.company ?? item.company}</span>
        <span class="position">{item.card?.title ?? item.title}</span>
        <span class="date">{item.card?.date ?? item.dateRange}</span>
        <span class="circle plus" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          >
            <path d="M4 12h16M12 4v16" />
          </svg>
        </span>
      </button>
    </li>
  {/each}
</ol>

<dialog
  bind:this={dialog}
  aria-labelledby="job-title"
  onclose={onClose}
  onpointerdown={(event) => {
    if (event.target === dialog) closeModalDialog(dialog);
  }}
>
  {#if job && active !== null}
    <div class="job-heading">
      <p class="job-date">{job.dateRange}</p>
      <h3 id="job-title">{job.company}</h3>
      <button
        class="circle close"
        type="button"
        aria-label="Close job details"
        onclick={() => closeModalDialog(dialog)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        >
          <path d="M5 5l14 14M19 5 5 19" />
        </svg>
      </button>
    </div>
    <article class="experience-modal" use:focusWhenScrollable aria-label="Role details">
      <h4>{job.title}</h4>
      {#if job.location}<p>{job.location}</p>{/if}
      {#if job.tagline}<p>{job.tagline}</p>{/if}
      {#if Array.isArray(job.description)}
        <ul class="achievements">
          {#each job.description as line}<li>{line}</li>{/each}
        </ul>
      {:else if job.description}
        <p class="achievements">{job.description}</p>
      {/if}
      {#if job.skills?.length}
        <ul class="skills">
          {#each job.skills as skill}<li>{skill}</li>{/each}
        </ul>
      {/if}
    </article>
  {/if}
</dialog>

<style>
  .timeline {
    border-bottom: 1px solid var(--line);
  }
  .role {
    display: grid;
    column-gap: 1rem;
    row-gap: 0.36rem;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    grid-template-areas: "company date more" "role date more";
    border-top: 1px solid var(--line);
    padding-block: clamp(1.5rem, 2.02vw, 2.75rem);
    width: 100%;
    text-align: left;
    letter-spacing: -0.012em;
  }
  .company {
    grid-area: company;
    line-height: 1.05;
    font: 675 clamp(1.45rem, 2.04vw, 2.72rem) / 1.11 var(--display);
    letter-spacing: -0.048em;
    transition: transform 0.29s var(--ease-out);
  }
  .position {
    grid-area: role;
    font-size: clamp(0.96rem, 1.16vw, 1.52rem);
    color: var(--silver);
    line-height: 1.32;
  }
  .date {
    grid-area: date;
    font: 500 clamp(0.77rem, 0.94vw, 1.02rem) var(--mono);
    color: #b7bfd1;
  }
  .plus {
    grid-area: more;
    width: clamp(2.3rem, 3vw, 3.4rem);
    border-color: var(--line);
  }
  .role:is(:hover, :focus-visible) .company {
    transform: translateX(0.17em);
  }
  .role:is(:hover, :focus-visible) .plus,
  .role:global(.tracked) .plus {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--space);
  }
  .role:is(:hover, :focus-visible) .plus {
    transform: rotate(0.25turn);
  }
  .role:global(.tracked) .date {
    color: #ff956d;
  }
  @media (max-width: 1230px) {
    .role {
      grid-template-columns: 1fr auto;
      grid-template-areas: "company more" "role more" "date more";
      gap: 0.25rem 0.8rem;
    }
    .date {
      margin-top: 0.36rem;
    }
  }
  @media (max-aspect-ratio: 1/1) and (min-width: 620px) {
    .role {
      grid-template-columns: 1fr auto auto;
      grid-template-areas: "company date more" "role date more";
    }
  }
</style>
