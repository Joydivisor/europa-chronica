// SPDX-License-Identifier: GPL-3.0-only
(() => {
  'use strict';

  const { chapters, images, coverImage, artworkByChapter } = window.EUROPA_RENAISSANCE_DATA;
  const language = window.EUROPA_I18N;
  const copy = {
    title: ['文艺复兴：城市、艺术与人的生活', 'The Renaissance: Cities, Art, and Human Lives'],
    short: ['文艺复兴特辑', 'Renaissance Feature'],
    dates: ['约 1300—1600 年', 'c. 1300–1600'],
    intro: [
      '从佛罗伦萨的银行和工坊出发，走进米兰的修道院、根特的教堂和威尼斯的印刷所。沿着作品、书籍与人的足迹，看看谁推动了文化变革，又有哪些人有机会参与。',
      'Start among the banks and workshops of Florence, then visit a Milanese refectory, a church in Ghent, and a Venetian press. Follow works of art, books, and people to see who shaped cultural change and who could take part.'
    ],
    contents: ['章节目录', 'Contents'],
    start: ['开始阅读', 'Start reading'],
    atlas: ['返回通史地图', 'Return to the atlas'],
    map: ['查看地图', 'View map'],
    returnToReading: ['返回特辑', 'Return to the feature'],
    locate: ['在地图上定位', 'Locate on map'],
    locateCity: ['城市定位', 'City reference'],
    locateSite: ['具体地点', 'Specific site'],
    previous: ['上一章', 'Previous chapter'],
    next: ['下一章', 'Next chapter'],
    evidence: ['材料细读', 'Read the evidence'],
    question: ['思考题', 'Discussion question'],
    answer: ['查看参考分析', 'Read a suggested analysis'],
    sources: ['参考资料', 'Sources'],
    imageCredit: ['图像来源与许可', 'Image credits and rights'],
    enlarge: ['放大图像', 'Enlarge image'],
    closeImage: ['关闭图像', 'Close image'],
    reformation: ['继续阅读宗教改革', 'Continue into the Reformation'],
    about: ['阅读特辑', 'Read the feature'],
    guide: ['跟随七章导览', 'A seven-chapter guide'],
    chapter: ['章', 'Chapter']
  };
  const local = value => language.locale === 'en' ? value.en : language.text(value.zh);
  const t = key => local({ zh: copy[key][0], en: copy[key][1] });
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const label = value => escape(local(value));
  const ui = key => escape(t(key));
  const icon = id => `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
  const find = id => chapters.find(chapter => chapter.id === id);
  const element = selector => document.querySelector(selector);

  function external(url, content) {
    return url ? `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${content}</a>` : content;
  }

  function sourceList(chapter, keys) {
    const sources = [...new Set(keys)].map(key => chapter.sources[key]);
    return `<details class="renaissance-sources">
      <summary>${ui('sources')}</summary>
      <ul>${sources.map(source => `<li>
        ${external(source.url, `<cite>${escape(source.title)}</cite>`)}
        <span>${escape(source.author)} · ${escape(source.locator)}</span>
      </li>`).join('')}</ul>
    </details>`;
  }

  function artwork(key, isCover = false, enlarged = false) {
    const image = images[key];
    if (!image) return '';
    const caption = image.caption ? label(image.caption) : '';
    const img = `<img src="assets/renaissance/${escape(image.file)}" width="${image.width}" height="${image.height}"
        alt="${label(image.alt)}" ${isCover || enlarged ? '' : 'loading="lazy"'} decoding="async">`;
    return `<figure class="renaissance-art${isCover ? ' renaissance-cover-art' : ''}">
      ${enlarged ? img : `<button class="renaissance-image-button" type="button" data-renaissance-image="${escape(key)}"
        aria-haspopup="dialog" aria-label="${ui('enlarge')} · ${label(image.title)}" title="${ui('enlarge')}">
        ${img}<span aria-hidden="true">${icon('plus')}</span>
      </button>`}
      <figcaption><cite>${label(image.title)}</cite><span>${escape(image.author)} · ${escape(image.date)}</span>
        ${caption ? `<p>${caption}</p>` : ''}
        <details>
          <summary>${ui('imageCredit')}</summary>
        <p>${external(image.sourceURL, escape(image.institution))} · ${external(image.rightsURL, escape(image.license))}</p>
        ${image.credit ? `<p>${escape(image.credit)}</p>` : ''}
        </details>
      </figcaption>
    </figure>`;
  }

  function toolbar(chapter) {
    return `<div class="renaissance-toolbar">
      ${chapter ? `<button type="button" data-renaissance-chapter="">${icon('book')}${ui('contents')}</button>` : `<span>${ui('short')}</span>`}
      <div class="renaissance-toolbar-actions">
        <button type="button" class="renaissance-map-switch" data-renaissance-map>${icon('map')}${ui('map')}</button>
        <button type="button" class="renaissance-exit" data-renaissance-exit title="${ui('atlas')}" aria-label="${ui('atlas')}">${icon('close')}</button>
      </div>
    </div>`;
  }

  function number(index) {
    return language.locale === 'en' ? `${t('chapter')} ${index + 1}` : `第 ${index + 1} ${t('chapter')}`;
  }

  function cover() {
    return `<div class="renaissance-cover">
      ${artwork(coverImage, true)}
      <div class="renaissance-cover-copy">
        <p class="renaissance-period">${ui('dates')}</p>
        <h1 id="renaissance-heading" tabindex="-1">${ui('title')}</h1>
        <p>${ui('intro')}</p>
        <button type="button" class="renaissance-primary" data-renaissance-chapter="${escape(chapters[0].id)}">${ui('start')}</button>
      </div>
      <nav class="renaissance-contents" aria-label="${ui('contents')}">
        <h2>${ui('contents')}</h2>
        <ol>${chapters.map((chapter, index) => `<li><button type="button" data-renaissance-chapter="${escape(chapter.id)}">
          <span class="renaissance-count" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
          <span><strong>${label(chapter.title)}</strong><small>${label(chapter.question)}</small></span>
        </button></li>`).join('')}</ol>
      </nav>
    </div>`;
  }

  function stopSection(chapter, stop, index) {
    const type = stop.type === 'site' ? 'locateSite' : 'locateCity';
    return `<section class="renaissance-stop" data-renaissance-section="${index}">
      <h2>${label(stop.title)}</h2>
      <button class="renaissance-locate" type="button" data-renaissance-moment="${index}" aria-pressed="false"
        aria-label="${ui('locate')} · ${label(stop.place)} · ${label(stop.date)}"
        title="${ui('locate')}">
        ${icon('pin')}<span>${label(stop.place)} <span aria-hidden="true">·</span> <time>${label(stop.date)}</time></span>
      </button>
      <p class="renaissance-map-note">${ui(type)} · ${label(stop.mapNote)}</p>
      ${stop.artwork?.map(key => artwork(key)).join('') || ''}
      ${stop.paragraphs.map(paragraph => `<p>${label(paragraph)}</p>`).join('')}
      ${sourceList(chapter, stop.sources)}
    </section>`;
  }

  function pagination(chapter, key) {
    const index = chapters.indexOf(chapter);
    const destination = chapters[index + (key === 'previous' ? -1 : 1)];
    if (!destination) return '';
    return `<button type="button" data-renaissance-chapter="${escape(destination.id)}">
      <small>${ui(key)}</small><span>${label(destination.title)}</span>
    </button>`;
  }

  function lesson(chapter) {
    const images = artworkByChapter[chapter.id] || [];
    return `<article class="renaissance-lesson">
      <header class="renaissance-lesson-header">
        <p class="renaissance-period">${escape(number(chapters.indexOf(chapter)))} / ${chapters.length}</p>
        <h1 id="renaissance-heading" tabindex="-1">${label(chapter.title)}</h1>
        <p class="renaissance-question">${label(chapter.question)}</p>
        <p>${label(chapter.intro)}</p>
      </header>
      ${chapter.stops.map((stop, index) => stopSection(chapter, stop, index)).join('')}
      <section class="renaissance-evidence">
        <p class="renaissance-period">${ui('evidence')}</p>
        <h2>${label(chapter.material.title)}</h2>
        ${images.length ? `<div class="renaissance-gallery">${images.map(key => artwork(key)).join('')}</div>` : ''}
        <p>${label(chapter.material.caption)}</p>
        <p>${label(chapter.material.analysis)}</p>
        ${sourceList(chapter, chapter.material.sources)}
      </section>
      <section class="renaissance-exercise">
        <h2>${ui('question')}</h2>
        <p>${label(chapter.exercise.question)}</p>
        <details><summary>${ui('answer')}</summary><p>${label(chapter.exercise.answer)}</p></details>
      </section>
      ${chapter.id === 'faith' ? `<button class="renaissance-entry" type="button" data-topic="reformation">
        ${icon('book')}<span><strong>${ui('reformation')}</strong></span>
      </button>` : ''}
      <nav class="renaissance-pagination" aria-label="${ui('contents')}">
        ${pagination(chapter, 'previous')}
        <button type="button" data-renaissance-chapter="">${ui('contents')}</button>
        ${pagination(chapter, 'next')}
      </nav>
    </article>`;
  }

  function highlight(index) {
    document.querySelectorAll('[data-renaissance-moment]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.renaissanceMoment) === index));
    });
  }

  function render(session, { preserve = false } = {}) {
    const reader = element('#renaissance-reader');
    const previous = preserve ? reader.querySelector('.renaissance-scroll') : null;
    const scrollTop = previous?.scrollTop;
    const expanded = previous ? [...previous.querySelectorAll('details')].map(details => details.open) : [];
    const chapter = find(session.chapter);
    reader.innerHTML = `${toolbar(chapter)}
      <div class="renaissance-scroll" tabindex="0" role="region" aria-labelledby="renaissance-heading">
        ${chapter ? lesson(chapter) : cover()}
      </div>`;
    highlight(session.moment);
    if (previous) {
      const scroller = reader.querySelector('.renaissance-scroll');
      [...scroller.querySelectorAll('details')].forEach((details, i) => { details.open = expanded[i] || false; });
      scroller.scrollTop = scrollTop;
    }
  }

  function launcher(active, visible) {
    const button = element('#renaissance-launch');
    button.querySelector('span').textContent = active ? t('returnToReading') : t('short');
    button.setAttribute('aria-expanded', String(visible));
    button.hidden = visible;
  }

  function entry() {
    return `<button type="button" class="renaissance-entry" data-renaissance-open data-no-i18n>
      ${icon('book')}<span><strong>${ui('short')}</strong><small>${ui('guide')}</small></span>
    </button>`;
  }

  function revealMoment(index) {
    const button = element(`[data-renaissance-moment="${index}"]`);
    button?.scrollIntoView?.({ block: 'center' });
    button?.focus({ preventScroll: true });
  }

  function openImage(key) {
    if (!images[key]) return;
    const dialog = element('#renaissance-art-dialog');
    dialog.querySelector('h2').textContent = local(images[key].title);
    dialog.querySelector('.dialog-close').setAttribute('aria-label', t('closeImage'));
    dialog.querySelector('#renaissance-art-content').innerHTML = artwork(key, false, true);
    if (!dialog.open) dialog.showModal();
  }

  window.EUROPA_RENAISSANCE = { find, local, t, render, entry, highlight, launcher, revealMoment, openImage };
})();
