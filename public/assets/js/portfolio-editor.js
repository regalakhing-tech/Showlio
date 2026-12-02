import { filterWorks, normalizePortfolio, portfolioProgress, visibleWorks, isShowlioWork, LOGO_SIZES } from './portfolio-model.js';
import { renderPortfolio, linkPlatform } from './portfolio-render.js';

const esc = (value = '') => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
// Icons missing from the shared sprite are drawn inline.
const glyphs = {
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
};
const i = name => `<svg class="pb-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyphs[name] || `<use href="/assets/workspace-icons.svg#${esc(name)}"/>`}</svg>`;
const types = [['website', 'Website'], ['app', 'App'], ['product', 'Product'], ['design', 'Design'], ['video', 'Video'], ['other', 'Other']];
const filterLabels = { all: 'All work', website: 'Websites', app: 'Apps', product: 'Products', design: 'Design', video: 'Video', other: 'Other' };
const typeIcons = { website: 'globe', app: 'phone', product: 'box', design: 'palette', video: 'video', other: 'sparkles' };
const heading = (icon, title, subtitle, id = '') => `<div class="pb-heading"><h1${id ? ` id="${id}"` : ''}><span class="pb-heading-icon">${i(icon)}</span>${title}</h1><p>${subtitle}</p></div>`;
const card = (icon, title, body) => `<section class="pb-card"><h2 class="pb-card-head"><span class="pb-card-icon">${i(icon)}</span>${title}</h2>${body}</section>`;
const selected = value => value ? ' is-active' : '';
const checked = value => value ? ' checked' : '';
const button = (action, label, icon = '', className = 'pb-outline') => `<button type="button" class="pb-btn ${className}" data-action="${action}">${icon ? i(icon) : ''}${label}</button>`;

function field(name, label, value, { type = 'text', max = 160, placeholder = '', required = false, hint = '', rows = 0, profile = true, count = false, locked = false } = {}) {
  const id = `pb-${profile ? 'profile' : 'work'}-${name}`;
  const described = [hint ? `${id}-hint` : '', count ? `${id}-count` : ''].filter(Boolean).join(' ');
  const attributes = `id="${id}" ${profile ? `data-profile="${name}"` : `name="${name}"`} maxlength="${max}"${required ? ' required' : ''}${described ? ` aria-describedby="${described}"` : ''}${count ? ' data-count' : ''}${locked ? ' readonly' : ''} placeholder="${esc(placeholder)}"`;
  const control = rows ? `<textarea ${attributes} rows="${rows}">${esc(value)}</textarea>` : `<input type="${type}" ${attributes} value="${esc(value)}">`;
  const counter = count ? `<small class="pb-count" id="${id}-count" aria-live="polite">${Array.from(String(value ?? '')).length}/${max}</small>` : '';
  return `<div class="pb-field"><label for="${id}">${label.replace(' (optional)', ' <span class="pb-optional">Optional</span>')}</label>${count ? `<div class="pb-count-wrap">${control}${counter}</div>` : control}${hint ? `<small id="${id}-hint">${hint}</small>` : ''}</div>`;
}

// Extra social links: paste any address and the right icon (Facebook, X, YouTube…) is picked from it.
function moreLinks(links = []) {
  const list = Array.isArray(links) ? links : [];
  return `<div class="pb-field"><label for="pb-link-input">More links <span class="pb-optional">Optional</span></label><div class="pb-skill-entry"><input id="pb-link-input" type="url" maxlength="500" placeholder="https://facebook.com/you" autocapitalize="none" spellcheck="false" aria-describedby="pb-links-hint"${list.length >= 6 ? ' disabled' : ''}>${button('add-link', 'Add', 'plus')}</div><small id="pb-links-hint">Facebook, X, YouTube, TikTok and more. The icon is added for you.</small></div>${list.length ? `<ul class="pb-links" aria-label="Your links">${list.map(url => { const site = linkPlatform(url); return `<li><span class="pb-link-icon">${site.icon}</span><span class="pb-link-text"><strong>${esc(site.label)}</strong><small>${esc(url)}</small></span><button type="button" class="pb-icon-button pb-danger-icon" data-remove-link="${esc(url)}" aria-label="Remove ${esc(site.label)} link" title="Remove">${i('trash')}</button></li>`; }).join('')}</ul>` : ''}`;
}

function identityUpload(profile, target, image) {
  const logo = target === 'logo';
  const inputId = `pb-upload-${target}`;
  const name = logo ? 'logo' : 'profile photo';
  return `<div class="pb-media-item"><label class="pb-upload pb-media-thumb${logo ? '' : ' is-round'}">${image ? `<img src="${esc(image)}" alt="Your ${name}">` : i(logo ? 'image' : 'user')}<input id="${inputId}" type="file" data-image-target="${target}" accept="image/jpeg,image/png,image/webp" aria-label="Upload ${name}"></label><div class="pb-media-text"><strong>${logo ? 'Logo' : 'Profile photo'}</strong><small>${logo ? 'Square, 512 × 512 px' : 'Clear and friendly'}</small><div class="pb-media-actions"><label class="pb-btn pb-outline pb-btn-sm" for="${inputId}">${i('upload')}${image ? 'Replace' : 'Upload'}</label>${profile[target] ? `<button type="button" class="pb-icon-button pb-danger-icon" data-clear-image="${target}" aria-label="Remove ${name}" title="Remove ${name}">${i('trash')}</button>` : ''}</div></div></div>`;
}

export function renderProfile(p) {
  const profile = p?.profile || {};
  const safe = normalizePortfolio(p).profile;
  return `<section class="pb-form-pane" aria-labelledby="pb-profile-title">${heading('user', 'Create your portfolio', 'Start with you. Add your work next.', 'pb-profile-title')}<div class="pb-form">
    ${card('camera', 'Photo & logo', `<div class="pb-media">${identityUpload(profile, 'avatar', safe.avatar)}${identityUpload(profile, 'logo', safe.logo)}</div><small class="pb-card-note">JPG, PNG or WebP, up to 5 MB each.</small>`)}
    ${card('edit', 'Basics', `<div class="pb-grid2">${field('name', 'Display name', profile.name, { max: 60, placeholder: 'Your name', required: true })}${field('brand', 'Brand name (optional)', profile.brand, { max: 40, placeholder: 'e.g. Khing Studio', hint: 'Shown beside your logo.' })}</div>
    ${field('role', 'Role', profile.role, { max: 100, placeholder: 'Product designer & developer', required: true })}
    ${field('intro', 'Introduction', profile.intro, { max: 400, placeholder: 'Tell people what you create.', rows: 3, count: true })}
    ${field('location', 'Location (optional)', profile.location, { max: 100, placeholder: 'City, country' })}`)}
    ${card('link', 'Portfolio link', `<div class="pb-field"><label for="pb-profile-slug">Page name</label><div class="pb-input-prefix"><span>/portfolio/view/</span><input id="pb-profile-slug" data-profile="slug" maxlength="80" type="text" value="${esc(profile.slug)}" placeholder="your-name" pattern="[a-z0-9]+(-[a-z0-9]+)*" autocapitalize="none" spellcheck="false" required aria-describedby="pb-slug-hint"></div><small id="pb-slug-hint">Lowercase letters, numbers and hyphens.</small></div>`)}
    ${card('mail', 'Contact & links', `${field('email', 'Email (optional)', profile.email, { type: 'email', max: 254, placeholder: 'hello@example.com' })}${field('website', 'Website (optional)', profile.website, { type: 'url', max: 2048, placeholder: 'https://your-website.com', hint: 'Use HTTPS links.' })}<div class="pb-grid2">${field('github', 'GitHub (optional)', profile.github, { type: 'url', max: 2048, placeholder: 'https://github.com/you' })}${field('linkedin', 'LinkedIn (optional)', profile.linkedin, { type: 'url', max: 2048, placeholder: 'https://linkedin.com/in/you' })}</div>${field('instagram', 'Instagram (optional)', profile.instagram, { type: 'url', max: 2048, placeholder: 'https://instagram.com/you' })}${moreLinks(profile.links)}`)}
  </div></section>`;
}

export function renderAbout(p) {
  const profile = p?.profile || {};
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  return `<section class="pb-form-pane">${heading('sparkles', 'A little more about you', 'Share your story and what you do best.')}<div class="pb-form">
    ${card('document', 'Your story', field('bio', 'Bio', profile.bio, { max: 500, rows: 6, placeholder: 'What inspires your work? Tell visitors about your experience and approach.', hint: 'A few thoughtful sentences help people get to know you.', count: true }))}
    ${card('star', 'Skills', `<div class="pb-field"><label for="pb-skill-input">Add a skill</label><div class="pb-skill-entry"><input id="pb-skill-input" type="text" maxlength="40" placeholder="e.g. Product design" aria-describedby="pb-skills-hint">${button('add-skill', 'Add', 'plus')}</div><small id="pb-skills-hint">Press Enter or choose Add.</small></div><div class="pb-chips" aria-label="Your skills">${skills.length ? skills.map(skill => `<span class="pb-chip">${esc(skill)}<button type="button" data-remove-skill="${esc(skill)}" aria-label="Remove ${esc(skill)}">${i('close')}</button></span>`).join('') : '<span class="pb-chips-empty">Your skills will appear here.</span>'}</div>`)}
    ${card('calendar', 'Availability', field('availability', 'Status (optional)', profile.availability, { placeholder: 'Open to freelance projects', hint: 'Shown with your contact details.' }))}
  </div></section>`;
}

function workCard(work, index, works, reorder, order) {
  const title = work.title || 'Untitled work';
  const type = types.find(([value]) => value === work.type) || types.at(-1);
  const image = normalizePortfolio({ works: [work] }).works[0]?.image;
  const included = work.visible !== false;
  const id = esc(work.id);
  const name = esc(title);
  const linked = isShowlioWork(work);
  return `<article class="pb-work-card" data-work-id="${id}" data-included="${included}" style="--i:${Math.min(order, 11)}"${reorder ? ' draggable="true"' : ''} aria-label="${name}">
    <button type="button" class="pb-work-image" data-edit-work="${id}" aria-label="Edit ${name}">${image ? `<img src="${esc(image)}" alt="" loading="lazy" draggable="false">` : `<span class="pb-work-placeholder">${i(typeIcons[type[0]])}</span>`}</button>
    ${reorder ? `<span class="pb-card-grip is-dragging-handle" title="Drag to reorder" aria-hidden="true">${i('grip')}</span>` : `<button type="button" class="pb-card-grip" data-action="reorder" aria-label="Reorder work" title="Reorder work">${i('grip')}</button>`}
    <div class="pb-card-menu"><button type="button" class="pb-icon-button pb-card-more" data-card-menu aria-expanded="false" aria-label="More actions for ${name}" title="More actions">${i('more')}</button><div class="pb-menu" role="group" aria-label="Actions for ${name}" hidden>
      <button type="button" data-edit-work="${id}">${i('pen')}Edit work</button>
      <label class="pb-menu-switch"><span>Show in portfolio</span><input class="pb-switch" type="checkbox" data-toggle-work="${id}"${checked(included)} aria-label="Include ${name} in portfolio"></label>
      ${linked ? '' : `<button type="button" class="pb-menu-danger" data-delete-work="${id}" aria-label="Delete ${name}">${i('trash')}Delete</button>`}
    </div></div>
    <div class="pb-card-body"><h2 title="${name}">${name}</h2><div class="pb-card-meta"><span class="pb-type-tag" data-type="${type[0]}">${type[1]}</span><span class="pb-status${included ? ' is-included' : ''}">${included ? 'Included' : 'Draft'}</span></div>${linked ? `<p class="pb-linked">${i('link')}From your Showlio uploads</p>` : ''}
    ${reorder ? `<div class="pb-card-actions"><span>Move</span><button type="button" class="pb-icon-button" data-move-work="-1" data-work-id="${id}" aria-label="Move ${name} earlier"${index === 0 ? ' disabled' : ''}>${i('arrow-left')}</button><button type="button" class="pb-icon-button pb-flip" data-move-work="1" data-work-id="${id}" aria-label="Move ${name} later"${index === works.length - 1 ? ' disabled' : ''}>${i('arrow-left')}</button></div>` : ''}</div>
  </article>`;
}

export function renderWorks(p, { query = '', type = 'all', reorder = false } = {}) {
  const works = Array.isArray(p?.works) ? p.works : [];
  const filtered = filterWorks(works, { query, type });
  const addMenu = `<div class="pb-split"><button type="button" class="pb-btn pb-primary pb-split-main" data-action="add-work">${i('plus')}Add work</button><button type="button" class="pb-btn pb-primary pb-split-toggle" data-action="add-menu" aria-expanded="false" aria-label="Choose a type of work to add">${i('chevron-down')}</button><div class="pb-menu pb-split-menu" role="group" aria-label="Add a type of work" hidden>${types.map(([value, label]) => `<button type="button" data-add-type="${value}">${i(typeIcons[value])}${label}</button>`).join('')}</div></div>`;
  return `<section class="pb-library"><div class="pb-heading-row">${heading('folder', 'Add work to your portfolio', 'Show the websites, apps, projects, and products you create.')}${addMenu}</div>
    <div class="pb-library-toolbar"><label class="pb-search">${i('search')}<span class="pb-sr-only">Search your work</span><input id="pb-work-search" type="search" value="${esc(query)}" placeholder="Search your work"></label><div class="pb-filters" aria-label="Filter work type">${Object.entries(filterLabels).map(([value, label]) => `<button type="button" data-work-filter="${value}" class="${type === value ? 'is-active' : ''}" aria-pressed="${type === value}">${label}</button>`).join('')}</div>${works.length ? `<span class="pb-work-count" title="${visibleWorks(p).length} included in your portfolio">${works.length} ${works.length === 1 ? 'item' : 'items'}</span>${button('reorder', reorder ? 'Done' : 'Reorder', reorder ? 'check' : 'list', reorder ? 'pb-primary pb-reorder' : 'pb-outline pb-reorder')}` : ''}</div>
    ${reorder ? '<p class="pb-reorder-hint">Drag a card, or use its arrow buttons, to change the order.</p>' : ''}
    <div class="pb-work-grid">${filtered.length ? filtered.map((work, order) => workCard(work, works.indexOf(work), works, reorder, order)).join('') : `<div class="pb-empty">${i(works.length ? 'search' : 'folder')}<h2>${works.length ? 'No matching work' : 'Make room for your best work'}</h2><p>${works.length ? 'Try another search or work type to find what you’re looking for.' : 'Projects you post on Showlio appear here automatically. You can also add any other work by hand.'}</p>${works.length ? '' : `<div class="pb-empty-actions">${button('add-work', 'Add your first work', 'plus', 'pb-primary')}<a class="pb-btn pb-ghost" href="/app/">${i('upload')}Post a project on Showlio</a></div>`}</div>`}</div>
  </section>`;
}

// Each template choice shows the creator's own portfolio in that template, as a scaled-down page.
// Ids are removed so the miniatures never clash with the live preview, and links and buttons become
// plain text: the miniature sits inside the template's own button, which cannot hold other controls.
const fonts = { classic: ['Plus Jakarta Sans', 'Friendly and modern.'], minimal: ['Newsreader + Public Sans', 'A serif for headings, a clean sans for text.'], showcase: ['Sora + Public Sans', 'Bold headings for a cinematic page.'], bento: ['Outfit + Public Sans', 'Rounded and tidy.'], gallery: ['Urbanist + Public Sans', 'Light and calm.'], developer: ['Geist + Geist Mono', 'Clean type with code-style tags.'] };
/** The typography line of the Style step, for the chosen template. */
export const typeRow = (layout) => { const [name, note] = fonts[layout] ?? fonts.classic; return `<span class="pb-type-pill">${name}${i('check')}</span><small>${note}</small>`; };
export const templateThumb = (p, layout) => renderPortfolio({ ...p, style: { ...p.style, layout } }, { embedded: true })
  .replace(/\s(?:id|aria-labelledby|for)="[^"]*"/g, '')
  .replace(/<(\/?)(?:button|a|details|summary)\b/g, '<$1span');

export function renderStyle(p) {
  const style = normalizePortfolio(p).style;
  const layouts = [['classic', 'Studio', 'Bright and image-first, with a photo collage.'], ['minimal', 'Editorial', 'Warm paper, serif type, one big project per row.'], ['showcase', 'Spotlight', 'Dark and cinematic, with your photo behind your name.'], ['bento', 'Bento', 'Tidy tiles: you, your skills and your latest work at a glance.'], ['gallery', 'Gallery', 'A calm wall of your work, each piece at its true shape.'], ['developer', 'Developer', 'Dark and quiet, with a portrait card and mono tags.']];
  const colors = [['#006aff', 'Blue'], ['#7958ef', 'Violet'], ['#15ad8a', 'Green'], ['#ec64a2', 'Pink'], ['#f09c45', 'Orange'], ['#172545', 'Navy']];
  return `<section class="pb-form-pane pb-style-pane">${heading('palette', 'Your portfolio, your style', 'Choose a look for your entire portfolio.')}<div class="pb-style-rows">
    <section class="pb-style-row" aria-label="Template"><div class="pb-style-layouts">${layouts.map(([value, label, description]) => `<button type="button" class="pb-style-option${selected(style.layout === value)}" data-style="layout" data-style-value="${value}" aria-pressed="${style.layout === value}"><span class="pb-template-thumb" aria-hidden="true"><span class="pb-template-page" data-layout="${value}" inert>${templateThumb(p, value)}</span></span><strong>${label}</strong><small>${description}</small></button>`).join('')}</div></section>
    <section class="pb-style-row"><h2>Accent color</h2><div class="pb-swatches">${colors.map(([value, label]) => `<button type="button" class="pb-swatch${selected(style.accent === value)}" data-style="accent" data-style-value="${value}" style="--swatch:${value}" aria-label="${label} accent" aria-pressed="${style.accent === value}"></button>`).join('')}<div class="pb-color-input"><input type="color" data-style="accent" value="${style.accent}" aria-label="Choose custom accent color"><input type="text" data-style="accent" value="${style.accent}" pattern="#[a-fA-F0-9]{6}" maxlength="7" aria-label="Accent color hex code" spellcheck="false"></div></div></section>
    <section class="pb-style-row"><h2>Page background</h2><div class="pb-choices">${[['white', 'White', 'A clean, neutral background.'], ['tint', 'Soft tint', 'A subtle tint of your accent.']].map(([value, label, description]) => `<button type="button" class="pb-choice${selected(style.background === value)}" data-style="background" data-style-value="${value}" aria-pressed="${style.background === value}"><span class="pb-radio" aria-hidden="true"></span><span><strong>${label}</strong><small>${description}</small></span></button>`).join('')}</div></section>
    <section class="pb-style-row"><h2>Typography</h2><div class="pb-type-row">${typeRow(style.layout)}</div></section>
    <section class="pb-style-row"><h2>Header</h2><div><label class="pb-toggle-row"><input class="pb-switch" type="checkbox" data-style="showLogo"${checked(style.showLogo)}><span><strong>Show my logo</strong><small>Your logo, or one drawn from your initials.</small></span></label><div class="pb-logo-size"><label for="pb-logo-size">Logo size</label><input id="pb-logo-size" type="range" data-style="logoSize" min="${LOGO_SIZES.min}" max="${LOGO_SIZES.max}" step="2" value="${style.logoSize}"${style.showLogo ? '' : ' disabled'} aria-describedby="pb-logo-size-value"><output id="pb-logo-size-value" for="pb-logo-size">${style.logoSize} px</output></div><label class="pb-toggle-row"><input class="pb-switch" type="checkbox" data-style="showAvatar"${checked(style.showAvatar)}><span><strong>Show profile photo</strong><small>Display your profile photo on your homepage.</small></span></label></div></section>
  </div><button type="button" class="pb-btn pb-ghost pb-reset" data-action="reset-style">${i('refresh')}Reset style</button></section>`;
}

export function renderPublish(p, { ready = false, snapshot = null, live = false, published = false } = {}) {
  const profile = p?.profile || {};
  const safe = normalizePortfolio(p).profile;
  const progress = portfolioProgress(p);
  const steps = ['Profile details', 'About & skills', 'Projects & products', 'Your style', 'Ready to create'];
  const count = visibleWorks(p).length;
  const savedTitle = live ? published ? 'Published on Showlio' : 'Ready to publish your portfolio' : 'Saved in this browser';
  const savedDescription = live ? published ? 'Share your public portfolio link and QR code. Anyone can open it while your profile is public.' : 'Choose Update portfolio to publish your saved logo, text, work and style to your public page.' : 'Open your saved portfolio or share its preview link and QR code. The preview is available in this browser.';
  const newDescription = live ? 'Publish your portfolio with your logo, introduction, work and style. You can keep editing and publish an updated version whenever you’re ready.' : 'Create a saved preview of your portfolio. You can keep editing your draft and create a fresh version whenever you’re ready.';
  return `<section class="pb-publish-summary">${heading('zap', snapshot ? 'Your portfolio is ready' : 'Ready for your next chapter?', snapshot ? 'Your saved portfolio brings it all together.' : 'Take one last look. Then bring your portfolio together.')}
    <div class="pb-publish-card${snapshot ? ' is-ready' : ''}"><div class="pb-publish-person">${safe.avatar || safe.logo ? `<img src="${esc(safe.avatar || safe.logo)}" alt="${esc(profile.name || 'Your profile')}">` : `<span class="pb-share-avatar" aria-hidden="true">${i('user')}</span>`}<h2>${esc(profile.name || 'Your portfolio')}</h2><p>${esc(profile.role || 'Your work, in one place')}</p></div><h2>${snapshot ? savedTitle : 'Your work deserves a home'}</h2><p>${snapshot ? savedDescription : newDescription}</p>${snapshot ? `${button('share', 'Share portfolio', 'link', 'pb-primary')}${button('open-saved', live ? 'Open public portfolio' : 'Open saved portfolio', 'external')}` : `<button type="button" class="pb-btn pb-primary" data-action="create-preview"${ready ? '' : ' disabled'}>${i('sparkles')}Create portfolio</button>`}<p class="pb-hint">${snapshot ? 'Publish again to show your latest draft changes.' : ready ? `${count} ${count === 1 ? 'work' : 'works'} will be included.` : 'Add your name, role, page name and at least one included work to continue.'}</p></div>
    <ul class="pb-checklist">${steps.map((label, index) => `<li class="${progress[index] ? 'is-complete' : ''}" style="--i:${index}">${i(progress[index] ? 'check-circle' : 'help')}<span>${label}${index === 2 ? ` <small>(${count} included)</small>` : ''}</span><span class="pb-sr-only">${progress[index] ? 'Complete' : 'Needs attention'}</span></li>`).join('')}</ul>
  </section>`;
}

export function renderWorkForm(work = {}) {
  const image = normalizePortfolio({ works: [work] }).works[0]?.image;
  // A Showlio project's title, description, photos and tools come from Showlio; edit them in the workspace.
  const linked = isShowlioWork(work);
  // Two steps in one form: the basics first, then the details. Both stay in the form, so saving reads every field.
  return `<form id="pb-work-form" data-step="1"><div class="pb-modal-body">
    <ol class="pb-wizard" aria-label="Steps"><li data-n="1" aria-current="step"><span class="pb-wizard-num">1</span>Basics</li><li data-n="2"><span class="pb-wizard-num">2</span>Details</li></ol>
    <div class="pb-form pb-work-step" data-work-step="1">${linked ? `<p class="pb-linked-note">${i('link')}<span>This project comes from your Showlio uploads. Its title, description, photos and tools update from there. Here you choose its type, your role, a link, and whether it shows.</span></p>` : ''}
    ${field('title', 'Work title', work.title, { profile: false, required: true, placeholder: 'Give your work a name', locked: linked })}
    <div class="pb-field"><label for="pb-work-type">Work type</label><select id="pb-work-type" name="type">${types.map(([value, label]) => `<option value="${value}"${(work.type || 'website') === value ? ' selected' : ''}>${label}</option>`).join('')}</select></div>
    ${linked ? (image ? `<div class="pb-field"><span>Cover image</span><span class="pb-upload pb-cover-upload is-linked"><img src="${esc(image)}" alt="Project cover from Showlio"></span></div>` : '') : `<div class="pb-field"><span>Cover image <span class="pb-optional">Optional</span></span><label class="pb-upload pb-cover-upload"><span id="pb-work-image-preview">${image ? `<img src="${esc(image)}" alt="Current work cover">` : `${i('upload')}<strong>Upload a cover image</strong><small>JPG, PNG or WebP · up to 5 MB</small>`}</span><input id="pb-work-image" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload work cover image"></label><button type="button" class="pb-btn pb-ghost pb-remove-image" data-action="clear-work-image">${i('trash')}Remove image</button></div>`}
    </div>
    <div class="pb-form pb-work-step" data-work-step="2">
    ${field('description', 'Description (optional)', work.description, { profile: false, max: 2000, rows: 3, placeholder: 'What did you create, and why does it matter?', locked: linked })}
    ${field('url', 'Project link (optional)', work.url, { profile: false, type: 'url', max: 2048, placeholder: 'https://your-project.com', hint: 'Use an HTTPS link.' })}
    <div class="pb-grid2">${field('role', 'Your role (optional)', work.role, { profile: false, placeholder: 'e.g. Product designer' })}${field('skills', 'Skills (optional)', Array.isArray(work.skills) ? work.skills.join(', ') : '', { profile: false, max: 1000, placeholder: 'Figma, React, Branding', hint: linked ? 'The tools listed on your Showlio project.' : 'Separate skills with commas.', locked: linked })}</div>
    <label class="pb-toggle-row"><input class="pb-switch" type="checkbox" name="visible"${checked(work.visible !== false)}><span><strong>Include in portfolio</strong><small>Turn this off to keep the work as a draft.</small></span></label>
    </div>
  </div><footer class="pb-modal-footer"><span class="pb-wizard-count">Step <b data-work-step-label>1</b> of 2</span><button type="button" class="pb-btn pb-outline" data-action="close-modal" data-work-only="1">Cancel</button><button type="button" class="pb-btn pb-outline" data-action="work-back" data-work-only="2">${i('arrow-left')}Back</button><button type="button" class="pb-btn pb-primary" data-action="work-next" data-work-only="1">Next${i('arrow')}</button><button type="submit" class="pb-btn pb-primary" data-work-only="2">Save work${i('check')}</button></footer></form>`;
}
