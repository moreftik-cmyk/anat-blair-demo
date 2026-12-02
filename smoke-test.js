const fs = require('fs');
const assert = require('assert');
const { JSDOM, VirtualConsole } = require('jsdom');

async function main() {
  const html = fs.readFileSync('index.html', 'utf8');
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error));
  const dom = new JSDOM(html, {
    url: 'https://moreftik-cmyk.github.io/anat-blair-demo/?onboarding=1&reset=1',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.alert = () => {};
      window.confirm = () => true;
      window.scrollTo = () => {};
      window.open = () => null;
      window.fetch = async () => ({ ok: false, json: async () => ({}) });
    }
  });
  await new Promise(resolve => setTimeout(resolve, 150));
  const { window } = dom;
  assert(window.CORE, 'CORE is exposed');
  assert.strictEqual(window.tab, 'team', 'direct onboarding link opens the therapists tab');
  assert.strictEqual(window.selTeam, 'P9', 'direct onboarding link selects the prepared therapist');
  assert.strictEqual(window.invitePreviewId, 'P9', 'direct onboarding link opens the first-login flow');
  assert(window.document.body.textContent.includes('מאיה ישראלי'), 'prepared therapist is visible');
  assert(html.includes('name="viewport"'), 'responsive viewport is present');
  assert(html.includes('@media(max-width:560px)'), 'mobile onboarding rules are present');
  assert.deepStrictEqual(
    Array.from(window.CORE.THERAPIST_FIELDS),
    ['אורתופדי', 'נוירולוגי', 'וסטיבולרי', 'רצפת אגן', 'אחר']
  );
  const imported = window.CORE.phys('P9');
  assert.strictEqual(imported.status, 'invited');
  assert.strictEqual(window.onboardingClients('P9').length, 2);
  window.go('team');
  assert(window.document.body.textContent.includes('קליטת טבלת האב'));
  window.openImportedOnboarding();
  assert(window.document.body.textContent.includes('הלקוחות המשויכים כרגע'));
  const commissionColumns = window.document.querySelectorAll('.client-commission-column input');
  assert.strictEqual(commissionColumns.length, 2, 'each assigned client should show the therapist commission');
  assert(Array.from(commissionColumns).every(input => input.value === '20%'));
  assert(window.document.body.textContent.includes('רצפת אגן'));
  assert(window.document.body.textContent.includes('עמלה שהוכנה מטבלת האב'));
  ['dash', 'leads', 'physio', 'cal', 'money', 'patient', 'team', 'prices'].forEach(tab => {
    window.go(tab);
    assert(window.document.getElementById('main').innerHTML.length > 50, `${tab} renders`);
  });
  const invited = window.CORE.invitePhysio('רשומת בדיקה', '050-9999999', 'test@example.com');
  assert(invited.ok);
  const removed = window.CORE.cancelInvite(invited.id, true);
  assert(removed.ok && removed.removed);
  assert.strictEqual(errors.length, 0, errors.map(e => e.message).join('\n'));
  console.log('jsdom smoke test passed with 0 errors');
  dom.window.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
