<script lang="ts">
  import { tick } from "svelte";
  import type { Job } from "../data/jobs";
  import { closeModalDialog, restoreDialogTrigger, showModalDialog } from "../lib/modalDialog";
  import { getOrbitGeometry } from "../lib/timelineGeometry";
  import "../styles/detail-modal.css";

  let { items }: { items: Job[] } = $props();
  let orbit = $derived(getOrbitGeometry(items.length));
  let active = $state<number | null>(null);
  let job = $derived(active === null ? undefined : items[active]);
  let dialog: HTMLDialogElement;
  let trigger: HTMLButtonElement;

  function planetPosition(index: number) {
    const x = (index % 4) * 100 / 3;
    const y = Math.floor(index / 4) % 2 * 100;
    return `${x}% ${y}%`;
  }

  async function openDetails(index: number, element: HTMLButtonElement) {
    trigger = element;
    active = index;
    await tick();
    showModalDialog(dialog);
  }

  function onClose() {
    active = null;
    restoreDialogTrigger(trigger);
  }

  function focusWhenScrollable(element: HTMLElement) {
    // Only add a tab stop when the description needs keyboard scrolling.
    const observer = new ResizeObserver(() => {
      if (element.scrollHeight > element.clientHeight) element.tabIndex = 0;
      else element.removeAttribute("tabindex");
    });
    observer.observe(element);
    return { destroy: () => observer.disconnect() };
  }
</script>

<div class="timeline">
  <svg class="orbit" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true">
    <path d={orbit.path} vector-effect="non-scaling-stroke" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.1 7"/>
  </svg>
  <ol>
    {#each items as item, i}
      <li>
        <button
          class="role"
          type="button"
          aria-haspopup="dialog"
          onclick={event => openDetails(i, event.currentTarget)}
        >
          <span class="planet" style:background-position={planetPosition(i)} aria-hidden="true"></span>
          <span class="company">{item.card?.company ?? item.company}</span>
          <span class="position">{item.card?.title ?? item.title}</span>
          <span class="date">{item.card?.date ?? item.dateRange}</span>
          <span class="circle plus" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
              <path d="M12 3v18M3 12h18"/>
            </svg>
          </span>
        </button>
      </li>
    {/each}
  </ol>
</div>

<dialog
  bind:this={dialog}
  aria-labelledby="job-title"
  onclose={onClose}
  onpointerdown={event => { if (event.target === dialog) closeModalDialog(dialog); }}
>
  {#if job && active !== null}
    <div class="job-heading">
      <span class="planet" style:background-position={planetPosition(active)} aria-hidden="true"></span>
      <p class="job-date">{job.dateRange}</p>
      <h3 id="job-title">{job.company}</h3>
      <button class="circle close" type="button" aria-label="Close job details" onclick={() => closeModalDialog(dialog)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <path d="M5 5l14 14m0-14L5 19"/>
        </svg>
      </button>
    </div>
    <article class="experience-modal" use:focusWhenScrollable aria-label="Role details">
      <h4>{job.title}</h4>
      {#if job.location}<p>{job.location}</p>{/if}
      {#if job.tagline}<p>{job.tagline}</p>{/if}
      {#if Array.isArray(job.description)}
        <ul class="achievements">{#each job.description as line}<li>{line}</li>{/each}</ul>
      {:else if job.description}
        <p class="achievements">{job.description}</p>
      {/if}
      {#if job.skills?.length}
        <ul class="skills" aria-label="Skills">{#each job.skills as skill}<li>{skill}</li>{/each}</ul>
      {/if}
    </article>
  {/if}
</dialog>

<style>
  .timeline {
    position: relative;
    --planet: clamp(4rem, 6.8vw, 8rem);
  }
  .orbit {
    position: absolute;
    left: calc(var(--planet) * .35);
    width: calc(var(--planet) * .3);
    height: 100%;
    color: #cbcfe2;
    pointer-events: none;
    mask-image: linear-gradient(transparent, black 7%, black 93%, transparent);
  }
  .role {
    position: relative;
    display: grid;
    grid-template-columns: 11% 31% 1fr 19% auto;
    align-items: center;
    width: 100%;
    min-height: calc(var(--planet) * 1.045);
    text-align: left;
    font-size: clamp(1rem, 1.58vw, 1.8rem);
    font-weight: 430;
    line-height: 1.25;
    color: var(--silver);
    letter-spacing: -.014em;
  }
  li + li .role::before {
    content: "";
    position: absolute;
    inset: 0 0 auto var(--planet);
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--line) 10% 90%, transparent);
  }
  .planet {
    position: relative;
    display: block;
    width: var(--planet);
    aspect-ratio: 1;
    background: url("/orbit/planets.webp") no-repeat;
    background-size: 400% 200%;
    mask-image: radial-gradient(closest-side, black 76%, transparent 100%);
    transition: transform 500ms var(--ease-out), filter 350ms;
  }
  .role .planet { translate: -5.4% 0; }
  li:nth-child(even) .planet { translate: 5.4% 0; }
  .company {
    font-size: 1.42em;
    color: var(--paper);
    font-weight: 645;
    letter-spacing: -.016em;
    padding-right: .6em;
  }
  .position { padding-right: .5rem; }
  .date {
    font-family: var(--mono);
    font-weight: 500;
    font-size: .88em;
    letter-spacing: -.03em;
  }
  .plus {
    color: var(--paper);
    border-width: 1.3px;
  }
  .role:is(:hover, :focus-visible) .plus {
    color: white;
    background: var(--orange);
    border-color: #ffa469;
    box-shadow: 0 0 1.25em #ff530852;
    transform: rotate(90deg);
  }
  .role:is(:hover, :focus-visible) .planet {
    transform: scale(1.19) rotate(-9deg);
    filter: brightness(1.2);
  }

  @media (max-width: 1000px) {
    .role { grid-template-columns: 11% 28% 1fr 20% auto; min-height: 6rem; }
    .company { font-size: 1.24em; }
    .date { font-size: .78em; }
  }
  @media (max-width: 760px) {
    .timeline { --planet: clamp(3.1rem, 14vw, 4.5rem); }
    .role {
      grid-template-columns: var(--planet) 1fr auto;
      grid-template-rows: auto auto auto;
      gap: .2rem clamp(.72rem, 3vw, 1.25rem);
      padding-block: 1.25rem;
      font-size: 1rem;
      min-height: 7.65rem;
    }
    .role .planet { grid-column: 1; grid-row: 1 / 4; }
    .company, .position, .date { grid-column: 2; padding: 0; }
    .company { font-size: 1.38em; }
    .position { font-size: .95em; text-wrap: pretty; }
    .date { margin-top: .12rem; color: #a4b0c5; }
    .plus { width: 36px; grid-column: 3; grid-row: 1 / 4; }
  }
</style>
