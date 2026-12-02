import { icon, esc, compact, avatar } from './workspace-shared.js';
import { personById, disciplines, disciplineById } from './workspace-data.js';
import { filterProjects } from './workspace-model.js';

// Small syntax highlighter for the code covers. Input is escaped first.
const highlight = (line) => esc(line).replace(/(&quot;.*?&quot;)|\b(import|export|from|const|async|await|function|return)\b|\b(true|false)\b|([A-Za-z_]\w*)(?=\()/g,
  (match, string, keyword, literal, call) => string ? `<b class="s">${string}</b>` : keyword ? `<b class="k">${keyword}</b>` : literal ? `<b class="n">${literal}</b>` : `<b class="f">${call}</b>`);

function codeCover(cover) {
  return `<span class="ws-pcover ws-cover-code" aria-hidden="true"><span class="ws-code-bar"><i></i><i></i><i></i><span>${icon('code')} ${esc(cover.file)}</span></span><span class="ws-code-lines">${cover.lines.map((line) => `<span>${highlight(line) || ' '}</span>`).join('')}</span></span>`;
}
function flowCover(cover) {
  const node = ([symbol, label], index) => `<span class="ws-flow-node" style="--n:${index}"><b>${icon(symbol)}</b><small>${esc(label)}</small></span>`;
  return `<span class="ws-pcover ws-cover-flow" aria-hidden="true"><span class="ws-flow-row">${cover.nodes.map(node).join('<i class="ws-flow-link"></i>')}</span>${cover.branch ? `<span class="ws-flow-branch"><i class="ws-flow-elbow"></i>${node(cover.branch, 3)}</span>` : ''}<span class="ws-flow-stat">${icon('zap')} ${esc(cover.stat)}</span></span>`;
}
// fit: the whole photo shows, letterboxed over a soft blurred copy of itself, so no part is cut off.
export function projectCover(project, size = 'card', fit = false) {
  if (project.cover?.type === 'code') return codeCover(project.cover);
  if (project.cover?.type === 'flow') return flowCover(project.cover);
  const photo = `<img src="${esc(project.image)}" alt="${esc(project.title)}" width="${size === 'card' ? 460 : 600}" height="${size === 'card' ? 310 : 360}" loading="lazy"${fit ? ' class="ws-cover-photo"' : ''}>`;
  return fit ? `<span class="ws-cover-fit"><img class="ws-cover-backdrop" src="${esc(project.image)}" alt="" aria-hidden="true" loading="lazy">${photo}</span>` : photo;
}
const discStyle = (category) => { const disc = disciplineById(category); return disc ? `--disc:${disc.color};--disc-tint:${disc.tint}` : ''; };

export function projectCard(project, state, index = 0) {
  const author = project.owner ? { ...state.profile, role: state.profile.headline } : personById(project.creator);
  const isSaved = state.bookmarks.includes(project.id);
  const isLiked = state.likes.includes(project.id);
  const primary = project.categories[0];
  const tools = (project.tools ?? []).slice(0, 2);
  return `<article class="ws-project" style="--i:${index};${discStyle(primary)}"><div class="ws-project-media"><button class="ws-project-open" data-project="${esc(project.id)}" aria-label="View ${esc(project.title)}">${projectCover(project, 'card', true)}</button><button class="ws-save ${isSaved ? 'is-active' : ''} ${state.popped === `bookmark:${project.id}` ? 'is-popping' : ''}" data-bookmark="${esc(project.id)}" aria-label="${isSaved ? 'Unsave' : 'Save'} ${esc(project.title)}" aria-pressed="${isSaved}">${icon('bookmark')}</button>${project.duration ? `<span class="ws-duration">${icon('play')} ${esc(project.duration)}</span>` : ''}</div><div class="ws-project-body"><button class="ws-project-title" data-project="${esc(project.id)}">${esc(project.title)}</button><p class="ws-project-description">${esc(project.description)}</p><div class="ws-pills"><button class="ws-pill ws-disc-pill" data-category="${esc(primary)}">${icon(disciplineById(primary)?.icon ?? 'tag')}${esc(primary)}</button>${tools.map((tool) => `<span class="ws-pill ws-tool-pill">${esc(tool)}</span>`).join('')}</div><button class="ws-project-person" data-person="${project.owner ? 'self' : esc(project.creator)}">${avatar(author)}<span><strong>${esc(author.name)} ${icon('verified')}</strong><small>${esc(author.role)}</small></span></button><div class="ws-project-stats"><span>${icon('eye')} ${compact(project.views)}</span><button data-like="${esc(project.id)}" class="${isLiked ? 'is-liked' : ''} ${state.popped === `like:${project.id}` ? 'is-popping' : ''}" aria-label="${isLiked ? 'Unlike' : 'Like'} ${esc(project.title)}" aria-pressed="${isLiked}">${icon('heart')} ${compact(project.likes + (isLiked ? 1 : 0))}</button><button data-comments="${esc(project.id)}" aria-label="View comments on ${esc(project.title)}">${icon('message')} ${compact(project.comments)}</button></div></div></article>`;
}

/** The community members whose portfolio matches the search, in this visit's random order. */
export const portfolioIds = (state) => {
  const query = String(state.feed?.query ?? '').trim().toLowerCase();
  return (state.portfolioOrder ?? state.creatorIds ?? []).filter((id) => { const person = personById(id); return !query || `${person.name} ${person.username ?? ''} ${person.role}`.toLowerCase().includes(query); });
};

/** Every community member's portfolio as a card that opens their page. */
export function portfolioGrid(state) {
  const ids = portfolioIds(state);
  if (!ids.length) return `<div class="ws-empty">${icon('users')}<h2>No portfolios here yet</h2><p>${state.feed?.query ? 'Try another name or role.' : 'When creators join Showlio, their portfolios appear here.'}</p></div>`;
  return `<div class="ws-folio-grid">${ids.map((id, index) => {
    const person = personById(id);
    const work = state.projects.filter((project) => project.creator === id);
    const cover = person.cover || work.find((project) => project.images?.length)?.images[0];
    // The card opens their profile here first; the full portfolio opens from there in a new tab.
    return `<button type="button" class="ws-folio" data-person="${person.username && person.username === state.profile?.username ? 'self' : esc(id)}" aria-label="Open ${esc(person.name)}'s profile" style="--i:${index};--hue:${Number(person.hue) || 220}"><span class="ws-folio-cover">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy" decoding="async">` : ''}</span><span class="ws-folio-body">${avatar(person, 'ws-folio-avatar')}<strong>${esc(person.name)} ${icon('verified')}</strong><small>${esc(person.role)}</small>${person.bio ? `<span class="ws-folio-bio">${esc(person.bio)}</span>` : ''}<span class="ws-folio-meta"><span>${work.length} ${work.length === 1 ? 'project' : 'projects'}</span><b>View profile ${icon('arrow')}</b></span></span></button>`;
  }).join('')}</div>`;
}

/**
 * Collections group the real work by discipline: biggest first, then most liked. Each carries its
 * project and creator counts, its most used tools and a cover from its own best-liked photo.
 * Disciplines with no work yet are left out.
 */
export function collectionsFrom(projects = []) {
  return disciplines.map((discipline, order) => {
    const work = projects.filter((project) => project.categories?.includes(discipline.id));
    const likes = work.reduce((sum, project) => sum + (Number(project.likes) || 0), 0);
    const cover = [...work].filter((project) => project.image && !project.cover?.type).sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0))[0]?.image ?? '';
    const tally = new Map();
    for (const tool of work.flatMap((project) => project.tools ?? [])) tally.set(tool, (tally.get(tool) ?? 0) + 1);
    const tools = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([tool]) => tool);
    return { ...discipline, order, count: work.length, creators: new Set(work.map((project) => project.owner ? 'self' : project.creator)).size, likes, cover, tools };
  }).filter((collection) => collection.count).sort((a, b) => b.count - a.count || b.likes - a.likes || a.order - b.order);
}
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Every collection as a card with its own photo, counts and top tools, for the "View all" window. */
export function collectionsGrid(projects) {
  const list = collectionsFrom(projects);
  if (!list.length) return `<div class="ws-empty">${icon('folder')}<h2>No collections yet</h2><p>Collections appear once creators post work.</p></div>`;
  return `<div class="ws-coll-grid">${list.map((item) => `<button class="ws-coll-card" data-category="${esc(item.id)}" data-collection style="--disc:${item.color};--disc-tint:${item.tint}"><span class="ws-coll-cover">${item.cover ? `<img src="${esc(item.cover)}" alt="" loading="lazy" decoding="async">` : icon(item.icon)}</span><span class="ws-coll-body"><span class="ws-coll-icon" aria-hidden="true">${icon(item.icon)}</span><strong>${esc(item.id)}</strong><small>${plural(item.count, 'project')} · ${plural(item.creators, 'creator')}</small>${item.tools.length ? `<span class="ws-coll-tools">${item.tools.map((tool) => `<i>${esc(tool)}</i>`).join('')}</span>` : ''}</span><b class="ws-coll-go" aria-hidden="true">${icon('arrow')}</b></button>`).join('')}</div>`;
}

/** The rail's featured collection (the biggest) and the next four, each opening Explore on that discipline. */
function collectionPanel(projects) {
  const [featured, ...rest] = collectionsFrom(projects);
  if (!featured) return `<p class="ws-recommended-empty">Collections appear here once creators post work.</p>`;
  const style = (item) => `--disc:${item.color};--disc-tint:${item.tint}`;
  return `<button class="ws-feature-card" data-category="${esc(featured.id)}" data-collection style="${style(featured)}" aria-label="View ${plural(featured.count, 'project')} in ${esc(featured.id)}"><span class="ws-feature-top"><span class="ws-feature-icon" aria-hidden="true">${icon(featured.icon)}</span><span class="ws-feature-badge">Top collection</span></span><strong>${esc(featured.id)}</strong><span class="ws-feature-meta">${plural(featured.count, 'project')} · ${plural(featured.creators, 'creator')}</span>${featured.tools.length ? `<span class="ws-feature-tools">${featured.tools.map((tool) => `<i>${esc(tool)}</i>`).join('')}</span>` : ''}<span class="ws-feature-go">View projects ${icon('arrow')}</span></button>${rest.slice(0, 4).map((item) => `<button class="ws-collection-row" data-category="${esc(item.id)}" data-collection style="${style(item)}">${item.cover ? `<img src="${esc(item.cover)}" alt="" width="82" height="58" loading="lazy">` : `<span class="ws-collection-icon" aria-hidden="true">${icon(item.icon)}</span>`}<span><strong>${esc(item.id)}</strong><small>${plural(item.count, 'project')} · ${plural(item.creators, 'creator')}</small></span>${icon('chevron')}</button>`).join('')}`;
}

const headings = {
  all: ['Explore portfolios', 'Code, AI automations, films and digital art from creators who show how they work.'],
  mine: ['My portfolio', 'The work you show on your public profile. Add projects to tell a fuller story.'],
  saved: ['Saved projects', 'Work you bookmarked to come back to.'],
};
export function renderExplore(state) {
  const results = filterProjects(state.projects, state.feed, state.bookmarks, state.forYouOrder);
  const [title, intro] = headings[state.feed.mineOnly ? 'mine' : state.feed.savedOnly ? 'saved' : 'all'];
  const scope = filterProjects(state.projects, { ...state.feed, category: 'All' }, state.bookmarks);
  const count = (category) => category === 'Profiles' ? portfolioIds(state).length : category === 'All' ? scope.length : scope.filter((project) => project.categories.includes(category)).length;
  // Portfolios comes first and opens by default; Video is left out of the row by choice.
  const tabs = [{ id: 'Profiles', icon: 'users', label: 'Portfolios', color: '#5b3df5', tint: '#f0edff' }, { id: 'All', icon: 'grid', label: 'All work', color: '#1f2a55', tint: '#eef2fa' }, ...disciplines.filter((item) => item.id !== 'Video').map((item) => ({ ...item, label: item.id }))];
  const profiles = state.feed.category === 'Profiles';
  // Only members of the community; sample creators are not shown.
  const recommendations = (state.creatorIds ?? []).slice(0, 5);
  const empty = `<div class="ws-empty">${icon('folder')}<h2>${state.feed.mineOnly && !state.feed.query && state.feed.category === 'All' ? 'Your portfolio is ready for its first project' : 'No projects here yet'}</h2><p>${state.feed.savedOnly ? 'Save a project with the bookmark button to find it here.' : 'Try another search or discipline, or add a project of your own.'}</p><div class="ws-modal-actions"><button class="ws-btn ws-soft" data-action="clear-filters">Show all work</button><button class="ws-btn ws-primary" data-action="share">${icon('plus')} Add a project</button></div></div>`;
  const work = `<div class="ws-feed-tabs" aria-label="Sort projects">${[['for-you', 'For you'], ['latest', 'Latest'], ['popular', 'Most popular'], ['trending', 'Trending']].map(([id, text]) => `<button data-sort="${id}" class="${state.feed.sort === id ? 'active' : ''}" aria-pressed="${state.feed.sort === id}">${text}</button>`).join('')}<button class="ws-btn ws-outline ws-filter-button" data-action="filter" aria-expanded="${state.feed.filtersOpen}">${icon('sliders')} Filter</button></div>${state.feed.filtersOpen ? `<div class="ws-filter-panel"><p>Refine your discovery</p><label><input id="ws-only-saved" type="checkbox" ${state.feed.savedOnly ? 'checked' : ''}> Only saved projects</label><button class="ws-text-button" data-action="clear-filters">Clear all filters</button></div>` : ''}${state.feed.query ? `<p class="ws-query-note">Results for “${esc(state.feed.query)}” <button class="ws-text-button" data-action="clear-search">${icon('close')} Clear search</button></p>` : ''}<p class="ws-result-status ws-sr" role="status">${results.length} projects found</p><div class="ws-project-grid">${results.length ? results.map((project, index) => projectCard(project, state, index)).join('') : empty}</div>`;
  return `<div class="ws-content-grid"><section class="ws-panel ws-explore-panel"><div class="ws-page-heading"><div><h1>${title}</h1><p>${intro}</p></div><div class="ws-heading-actions"><button class="ws-btn ws-outline ws-refresh" data-action="refresh-feed" aria-label="Refresh projects and portfolios" title="Refresh">${icon('refresh')}</button><button class="ws-btn ws-primary" data-action="share">${icon('plus')} Add a project</button></div></div><div class="ws-disciplines" role="group" aria-label="Show portfolios or filter work by discipline">${tabs.map((tab) => `<button class="ws-discipline ${state.feed.category === tab.id ? 'active' : ''}" data-category="${tab.id}" aria-pressed="${state.feed.category === tab.id}" style="--disc:${tab.color};--disc-tint:${tab.tint}"><span class="ws-discipline-icon">${icon(tab.icon)}</span><b>${count(tab.id)}</b><span class="ws-discipline-label">${tab.label}</span></button>`).join('')}</div>${profiles ? portfolioGrid(state) : work}</section><aside class="ws-right-rail"><section class="ws-panel ws-collection-panel"><div class="ws-panel-heading"><h2>Featured collection</h2><button data-action="collections" class="ws-text-button">View all</button></div>${collectionPanel(state.projects)}</section><section class="ws-panel ws-recommended"><div class="ws-panel-heading"><h2>Recommended creators</h2><button class="ws-text-button" data-action="creators">View all</button></div>${recommendations.length ? '' : '<p class="ws-recommended-empty">No other creators yet. When people join and share their work, they’ll appear here.</p>'}${recommendations.map((id) => { const person = personById(id); const follows = state.following.includes(id); return `<div class="ws-recommended-row"><button data-person="${esc(id)}">${avatar(person)}<span><strong>${esc(person.name)} ${icon('verified')}</strong><small>${esc(person.role)}</small></span></button><button class="ws-follow ${follows ? 'following' : ''}" data-follow="${esc(id)}" aria-pressed="${follows}">${follows ? `${icon('check')} Following` : 'Follow'}</button></div>`; }).join('')}</section></aside></div>`;
}
