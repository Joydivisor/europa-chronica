// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '../dist');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(match => match[1]);
const manifest = JSON.parse(read('assets/renaissance/manifest.json'));

function open(query, viewport = 1280) {
  const errors = [];
  const console = new VirtualConsole();
  console.on('error', message => errors.push(String(message)));
  console.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, {
    url: 'https://example.test/atlas/' + query,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: console,
  });
  const w = dom.window;
  Object.defineProperty(w, 'innerWidth', { value: viewport, configurable: true });
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get: () => viewport > 850 ? 750 : viewport });
  Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get: () => 590 });
  w.matchMedia = () => ({ matches: true });
  w.ResizeObserver = class { observe() {} };
  w.HTMLDialogElement.prototype.show = w.HTMLDialogElement.prototype.showModal = function() {
    this.setAttribute('open', '');
  };
  w.HTMLDialogElement.prototype.close = function() { this.removeAttribute('open'); };
  const empty = { type: 'FeatureCollection', features: [] };
  w.fetch = async () => ({ ok: true, json: async () => empty });
  for (const file of scripts) w.eval(read(file));
  const $ = selector => w.document.querySelector(selector);
  const $$ = selector => [...w.document.querySelectorAll(selector)];
  const click = selector => {
    const target = $(selector);
    assert(target, selector);
    target.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  };
  return { dom, w, $, $$, click, errors };
}

function validateData(data) {
  const { chapters, images, coverImage, artworkByChapter } = data;
  const bilingual = value => {
    assert(value.zh.trim().length > 0);
    assert(value.en.trim().length > 0);
  };
  assert.equal(chapters.length, 7);
  assert.equal(new Set(chapters.map(chapter => chapter.id)).size, chapters.length);
  assert.equal(chapters.reduce((total, chapter) => total + chapter.stops.length, 0), 26);
  const usage = new Set([coverImage]);
  for (const chapter of chapters) {
    for (const value of [chapter.title, chapter.question, chapter.intro, chapter.material.title,
      chapter.material.caption, chapter.material.analysis, chapter.exercise.question, chapter.exercise.answer]) {
      bilingual(value);
    }
    assert(chapter.stops.length >= 3 && chapter.stops.length <= 4);
    const checkSources = keys => {
      assert(keys.length >= 1);
      for (const key of keys) {
        const source = chapter.sources[key];
        assert(source?.title && source.author && source.locator, chapter.id + ' source ' + key);
        if (source.url) assert.equal(new URL(source.url).protocol, 'https:');
      }
    };
    checkSources(chapter.material.sources);
    for (const stop of chapter.stops) {
      for (const value of [stop.title, stop.date, stop.place, stop.mapNote, ...stop.paragraphs]) bilingual(value);
      assert(stop.paragraphs.length >= 2);
      assert(Number.isInteger(stop.year) && stop.year >= 1300 && stop.year <= 1600);
      assert(['site', 'city'].includes(stop.type));
      const [lon, lat] = stop.coordinates;
      assert(lon > -10 && lon < 30 && lat > 35 && lat < 60, stop.place.en);
      checkSources(stop.sources);
      for (const key of stop.artwork || []) usage.add(key);
    }
    for (const key of artworkByChapter[chapter.id] || []) usage.add(key);
  }
  assert.deepEqual([...usage].sort(), Object.keys(images).sort());
  for (const key of usage) {
    const image = images[key];
    const item = manifest[key];
    bilingual(image.title);
    bilingual(image.caption);
    bilingual(image.alt);
    assert(image.width > 0 && image.height > 0);
    assert(image.author && image.institution && item.objectID && image.license);
    for (const url of [image.sourceURL, image.rightsURL, image.licenseURL]) assert.equal(new URL(url).protocol, 'https:');
    assert.equal(item.filename, image.file);
    const file = fs.readFileSync(path.join(root, 'assets/renaissance', image.file));
    assert.equal(crypto.createHash('sha256').update(file).digest('hex'), item.sha256);
  }
}

async function test() {
  const atlas = open('?year=1200');
  const { w, $, $$, click } = atlas;
  let shared;
  try {
    validateData(w.EUROPA_RENAISSANCE_DATA);
    await new Promise(resolve => setImmediate(resolve));
    assert(w.atlasAPI.ready(), 'Map must be ready before checking feature markers');
    assert.equal($('#renaissance-reader').hidden, true);
    click('#renaissance-launch');
    assert.equal($('#renaissance-reader').hidden, false);
    assert.equal($('.renaissance-contents ol').children.length, 7);
    assert.equal($('#renaissance-reader img').getAttribute('src'), 'assets/renaissance/ideal-city.webp');
    click('[data-renaissance-image="ideal-city"]');
    assert($('#renaissance-art-dialog').open);
    assert.equal($('#renaissance-art-dialog img').getAttribute('src'), 'assets/renaissance/ideal-city.webp');
    assert($('#renaissance-art-dialog figcaption details a'));
    click('#renaissance-art-dialog .dialog-close');
    assert(!$('#renaissance-art-dialog').open);
    assert.equal(w.atlasAPI.inspect().year, 1450);
    assert.equal(new URL(w.location.href).searchParams.get('feature'), 'renaissance');

    for (const chapter of w.EUROPA_RENAISSANCE_DATA.chapters) {
      click(`.renaissance-contents [data-renaissance-chapter="${chapter.id}"]`);
      assert.equal($$('.renaissance-stop').length, chapter.stops.length);
      assert.equal($('#renaissance-heading').textContent, chapter.title.zh);
      assert.equal(w.atlasAPI.inspect().year, chapter.stops[0].year);
      assert($('.renaissance-exercise details summary'));
      assert($('.renaissance-evidence .renaissance-sources cite'));
      for (const [index, stop] of chapter.stops.entries()) {
        click(`[data-renaissance-moment="${index}"]`);
        assert.equal($('#year-input').value, String(stop.year));
        assert.equal($('.renaissance-map-pin text').textContent, stop.place.zh);
        assert.equal($$('[data-renaissance-moment][aria-pressed="true"]').length, 1);
        assert.equal(new URL(w.location.href).searchParams.get('moment'), String(index + 1));
      }
      click('.renaissance-toolbar [data-renaissance-chapter]');
    }

    click('.renaissance-contents [data-renaissance-chapter="art"]');
    click('[data-renaissance-moment="1"]');
    const latitudeMarker = $('.renaissance-map-pin').getAttribute('transform');
    $('.renaissance-exercise details').open = true;
    $('.renaissance-scroll').scrollTop = 370;
    w.atlasAPI.setLanguage('zh-TW');
    assert($('#renaissance-heading').textContent.includes('樣'));
    w.atlasAPI.setLanguage('en');
    assert.equal($('#renaissance-heading').textContent, w.EUROPA_RENAISSANCE_DATA.chapters[2].title.en);
    assert(!/[\u3400-\u9fff]/.test($('#renaissance-reader').textContent));
    assert($('.renaissance-exercise details').open);
    assert.equal($('.renaissance-scroll').scrollTop, 370);
    assert.equal($('.renaissance-map-pin').getAttribute('transform'), latitudeMarker);
    assert.equal(w.atlasAPI.inspect().year, 1504);
    shared = new URL(w.location.href).search;
    assert(shared.includes('lang=en') && shared.includes('chapter=art') && shared.includes('moment=2'));

    click('#panel-toggle');
    assert($('#renaissance-reader').hasAttribute('inert'));
    assert(!$('#renaissance-launch').hidden);
    click('#renaissance-launch');
    assert.equal($('.renaissance-scroll').scrollTop, 370);
    assert.equal($('#renaissance-reader').hasAttribute('inert'), false);

    const input = $('#year-input');
    input.value = '1520';
    input.dispatchEvent(new w.Event('change', { bubbles: true }));
    assert.equal(w.atlasAPI.inspect().year, 1520);
    assert.equal(w.atlasAPI.inspect().feature.chapter, 'art');
    assert.equal($('.renaissance-map-pin'), null);
    assert.equal(new URL(w.location.href).searchParams.get('moment'), null);

    click('[data-renaissance-exit]');
    assert($('#renaissance-reader').hidden);
    assert.equal(w.atlasAPI.inspect().feature, null);
    assert.equal(new URL(w.location.href).searchParams.get('feature'), null);
    click('#sources-button');
    click('#sources-content [data-renaissance-open]');
    assert(!$('#sources-dialog').open);
    click('.renaissance-contents [data-renaissance-chapter="faith"]');
    click('#renaissance-reader [data-topic="reformation"]');
    assert.equal(w.atlasAPI.inspect().topic, 'reformation');
    assert.equal(w.atlasAPI.inspect().feature, null);
    assert(w.atlasAPI.search('Medici').some(result => result.type === 'renaissance'));
    assert.deepEqual(atlas.errors, []);
  } finally {
    await new Promise(resolve => setImmediate(resolve));
    w.close();
  }

  const phone = open(shared, 390);
  try {
    const { $, click, w } = phone;
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(w.atlasAPI.inspect().year, 1504);
    assert.equal(w.atlasAPI.inspect().feature.chapter, 'art');
    assert.equal(w.atlasAPI.inspect().language, 'en');
    assert.equal($('[data-renaissance-moment="1"]').getAttribute('aria-pressed'), 'true');
    $('.renaissance-scroll').scrollTop = 460;
    click('[data-renaissance-map]');
    assert(!$('#sidebar').classList.contains('open'));
    assert($('#renaissance-reader').hasAttribute('inert'));
    click('#renaissance-launch');
    assert.equal($('.renaissance-scroll').scrollTop, 460);
    click('[data-renaissance-moment="2"]');
    assert.equal(w.atlasAPI.inspect().year, 1436);
    assert(!$('#sidebar').classList.contains('open'));
    click('.renaissance-map-pin');
    assert($('#sidebar').classList.contains('open'));
    assert.equal(w.document.activeElement, $('[data-renaissance-moment="2"]'));
    w.document.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    assert.equal(w.atlasAPI.inspect().year, 1436);
    assert.deepEqual(phone.errors, []);
  } finally {
    await new Promise(resolve => setImmediate(resolve));
    phone.w.close();
  }
  console.log('PASS: 7 Renaissance chapters, 26 map stops, source and image references, three languages, chapter links, manual map control and mobile reading state.');
}

test().catch(error => { console.error(error); process.exitCode = 1; });
