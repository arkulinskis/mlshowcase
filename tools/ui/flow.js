/* The main user journey, run inside the real app (Anvil App Server) by tools/ui_test.py through tools/live/drive.mjs.
   Resolves to {ok, log}. Keep log lines ASCII (the Windows console). ADD THE APP'S OWN JOURNEYS HERE as you build
   features: every page reached, every main button pressed, the result checked on screen. */
(async function () {
  const log = [], t0 = Date.now();
  const say = (m) => log.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + m);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, what, ms) {
    const end = Date.now() + (ms || 20000);
    while (Date.now() < end) { try { const v = fn(); if (v) return v; } catch (e) {} await sleep(150); }
    throw new Error('timed out waiting for: ' + what);
  }
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const byText = (sel, text) => $$(sel).find((e) => e.textContent.trim().replace(/\s+/g, ' ') === text);
  async function click(sel, text) {
    const el = await until(() => (text ? byText(sel, text) : $(sel)), sel + (text ? ' "' + text + '"' : ''));
    el.scrollIntoView({ block: 'center' });
    el.click();
    return el;
  }
  function type(input, value) {
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  async function page(hash, ready, what) {
    if (location.hash !== hash) window.UI_READY = false;  // the old page stays until the router runs
    location.hash = hash;
    await until(() => window.UI_READY && location.hash === hash && ready(), what || hash, 30000);
    await sleep(300);
  }
  const ok = (cond, msg) => { if (!cond) throw new Error('FAILED: ' + msg); say('ok   ' + msg); };

  try {
    // ---- landing (visitors)
    await page('#landing', () => $('.lp-hero'), 'landing');
    ok($('.lp-hero a[href="#auth/signup"]'), 'landing: hero with a sign-up link');
    ok($('.ui-header .ui-btn.primary'), 'landing: Get started in the header');
    await until(() => $('.mx-case canvas') && /No\. \d\d/.test($('.mx-case-no').textContent), 'specimen case drawn');
    ok($$('.mx-hallrow').length === 10, 'landing: the ten halls');
    ok($$('.lp-section .mx-card').length === 6, 'landing: six picks');
    ok($$('.mx-tour').length === 5, 'landing: five tours');

    // ---- the collection: all, search, a hall
    await page('#collection', () => $$('.mx-card').length > 40, 'collection');
    ok($$('.mx-card').length === 52, 'collection: 52 exhibits');
    type($('.mx-search input'), 'receipt');
    await until(() => $$('.mx-card').length < 52, 'search filters');
    ok($$('.mx-card').some((c) => /Receipt/i.test(c.textContent)), 'collection: search finds the receipt reader');
    type($('.mx-search input'), 'zzzqqq');
    await until(() => $('.ui-empty') && $('.ui-empty').offsetParent, 'empty state');
    ok(true, 'collection: no match shows the empty state');
    await page('#collection/hood', () => $$('.mx-card').length > 0, 'a hall');
    ok($$('.mx-card').length < 52 && $$('.mx-card').every((c) => /Under the hood/.test(c.textContent)), 'collection: a hall shows only its exhibits');
    await click('.ui-seg button', 'In your browser');
    ok($$('.mx-card').every((c) => c.getAttribute('data-runs') === 'browser'), 'collection: the where-it-runs filter');

    // ---- exhibits: each kind of demo opens on its sample run
    async function exhibit(id, ready, what) {
      await page('#exhibit/' + id, () => $('.dm') && ready(), id);
      ok(!$('.dm-status.err'), id + ': no error');
      ok(true, id + ': ' + what);
    }
    await exhibit('review-triage', () => $$('.dm-review').length >= 12, 'twelve sorted reviews');
    await exhibit('translate', () => /Sample run/.test(($('.dm-badge') || {}).textContent || '') && $('.dm-answer .dm-kv'), 'saved Claude answer, readable');
    await click('.dm-top .dm-seg button:nth-child(2)');
    await until(() => $('.dm-answer .dm-kv'), 'second sample');
    await click('.dm-answer .dm-seg button', 'JSON');
    ok(/"translation"/.test($('.dm-answer pre').textContent), 'translate: JSON view of the answer');
    await click('.dm-llm .dm-btn.primary');
    await until(() => $('.dm-keypanel'), 'key panel');
    type($('.dm-keypanel input[type=password]'), 'not-a-key');
    await click('.dm-keypanel .dm-btn.primary');
    ok(/does not look like/.test($('.dm-llm').textContent), 'translate: a wrong key is refused before anything is sent');
    await exhibit('trip-agent', () => $$('.dm-step').length >= 3, 'agent steps play back');
    await exhibit('rag-citations', () => $('.dm-library li.hit'), 'cited documents light up');
    await exhibit('alt-text', () => $('.dm-picture img') && $('.dm-answer .dm-kv'), 'photo and its saved alt text');
    await exhibit('token-costs', () => $$('.dm-table tbody tr').length === 3, 'three models priced');
    await exhibit('chunking', () => $$('.dm-chunk').length > 2, 'chunks drawn');
    const chunks = $$('.dm-chunk').length;
    const sel = $('.dm-body select'); sel.value = 'para'; sel.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => $$('.dm-chunk').length !== chunks, 'rechunked');
    ok(true, 'chunking: another split changes the chunks');
    await exhibit('judge-calibration', () => /kappa/.test($('.dm-body').textContent), 'agreement scored');
    const k1 = $('.dm-barrow.hot b').textContent;
    $('button.dm-grade').click();
    await until(() => $('.dm-barrow.hot b').textContent !== k1, 'kappa moves');
    ok(true, 'judge: flipping a grade changes kappa');
    await exhibit('language-detect', () => $$('.dm-barrow').length >= 3, 'trigram scores');
    ok(/Latvian/.test($('.dm-barrow.hot').textContent), 'language-detect: Latvian sample detected');
    await exhibit('will-it-fit', () => /GB/.test($('.dm-big b').textContent), 'memory estimate');
    await exhibit('voice-casting', () => $$('.dm-voice audio').length === 8, 'eight voices');
    await exhibit('emotion-dial', () => $$('.dm-voice audio').length === 4, 'four emotion takes');
    await exhibit('voice-conversion', () => $$('.dm audio').length >= 2, 'before and after voices');
    await exhibit('meaning-search', () => $$('.dm-note-row').length >= 2, 'saved meaning search');
    await exhibit('photo-sorter', () => $$('.dm-photo').length === 8, 'eight sorted photos');
    await exhibit('inbox-sorter', () => $$('.dm-mailrow').length >= 10, 'sorted inbox');
    await exhibit('remove-background', () => $('.dm-compare'), 'before / after slider');
    await exhibit('auto-captions', () => $('.dm-reel'), 'caption reel');
    await exhibit('video-as-code', () => $('.dm-code-in'), 'timeline editor');
    await exhibit('image-generation', () => $$('.dm-flowstep').length >= 4, 'pipeline steps');
    await click('.dm-btn', 'Next step');
    ok($$('.dm-flowstep')[1].classList.contains('on'), 'glass case: Next steps through the pipeline');
    await exhibit('face-mesh', () => $('.dm canvas') && $('.dm-btn.primary'), 'camera stage ready');
    await click('.mx-tabs button', 'Install it');
    ok($('.mx-insts') && $('.mx-insts').offsetParent && $$('.mx-inst').length >= 2, 'exhibit: install steps');
    await click('.mx-tabs button', 'Learn more');
    ok($$('.mx-learn').length >= 2, 'exhibit: learn links');
    await until(() => /tried/i.test($('.anvil-role-mx-counts').textContent), 'counts');
    ok(true, 'exhibit: run counter shows');
    await click('.mx-label-side button', 'Save to my bench');
    await until(() => byText('.mx-label-side button', 'Saved to your bench'), 'saved');
    ok(true, 'exhibit: guests can save to this browser');

    // ---- tours + bench (guest)
    await page('#tours', () => $$('.mx-tour').length === 5, 'tours');
    await page('#tours/a-day', () => $$('.mx-stop').length >= 8, 'a tour');
    ok(true, 'tours: a tour lists its stops');
    await page('#bench', () => $('.page-bench'), 'bench');
    ok($$('.page-bench .mx-card').some((c) => /Face/i.test(c.textContent)), 'bench: the saved exhibit is on the guest bench');
    ok($$('.mx-tried-row').length >= 5, 'bench: tried exhibits are listed');

    // ---- members-only page sends visitors to sign in, then back
    await page('#profile', () => true);
    await until(() => window.UI_READY && $$('.au-card input').length >= 2, 'redirected to sign in');
    ok(true, 'a members-only page asks visitors to sign in');

    // ---- sign up
    await click('.au-card .ui-seg button', 'Create account');
    await until(() => $$('.au-card input[type=password]').length && $$('.au-card input').filter((i) => i.offsetParent).length >= 3, 'sign-up form');
    const inputs = $$('.au-card input[type=text], .au-card input[type=email], .au-card input[type=password]').filter((i) => i.offsetParent);
    type(inputs[0], 'Flow Tester'); type(inputs[1], 'flow' + Date.now() + '@example.com'); type(inputs[2], 'Hb-' + Math.random().toString(36).slice(2) + '-Kq7');
    const tick = $('.au-card input[type=checkbox]');
    if (tick && !tick.checked) tick.click();
    await click('.anvil-role-btn-block button', 'Create account');
    await until(() => location.hash === '#profile' && window.UI_READY && $('.pf-grid'), 'back on the page they wanted', 40000);
    ok(true, 'sign-up: signed in and sent on to the page they asked for');
    ok($('.anvil-role-avatar button') && /FT/.test($('.anvil-role-avatar button').textContent), 'header: account button with initials');

    // ---- bench (member): the guest bench came along; key settings dialog
    await page('#bench', () => $('.page-bench') && $('.mx-keycard'), 'member bench');
    await until(() => $$('.page-bench .mx-card').some((c) => /Face/i.test(c.textContent)), 'merged bench');
    ok(true, 'bench: what the guest saved joined the account');
    await click('.mx-keycard button', 'Key settings');
    await until(() => $('.anvil-modal-content .dm-keypanel'), 'key dialog');
    ok(/never to our server/.test($('.anvil-modal-content').textContent), 'key dialog: says where the key goes');
    await click('.anvil-modal-content button', 'Done');
    await until(() => !$('.anvil-modal-content .dm-keypanel'), 'dialog closed');

    // ---- profile: change the name
    await page('#profile', () => $('.pf-grid'), 'profile');
    type($('.pf-grid input'), 'Flow Tester Two');
    await click('.pf-grid .anvil-role-btn-primary button', 'Save');
    await until(() => /Flow Tester Two/.test($('.pf-head').textContent), 'name saved');
    ok(true, 'profile: name saved');

    // ---- light / dark switch in the account menu
    await click('.anvil-role-avatar button');
    await click('.ui-menu .ui-seg button', 'Dark');
    ok(document.documentElement.classList.contains('ui-dark'), 'menu: Dark switches the theme');
    await click('.ui-menu .ui-seg button', 'Auto');

    // ---- sign out
    await click('.ui-menu button', 'Sign out');
    await until(() => location.hash === '#landing' && window.UI_READY && $('.ui-header .ui-btn.primary'), 'signed out');
    ok(true, 'sign out: back to the landing page as a visitor');

    say('PASSED');
    return { ok: true, log: log };
  } catch (e) {
    say(String(e && e.message || e));
    return { ok: false, log: log };
  }
})();
