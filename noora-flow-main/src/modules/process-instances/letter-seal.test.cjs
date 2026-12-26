const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const templates = path.resolve(__dirname, '../../../assets/templates');
for (const name of ['letter', 'letter-atieh', 'letter-without-design']) {
  test(name + ' selects the office seal from the signed letter', () => {
    const render = ejs.compile(fs.readFileSync(path.join(templates, 'secretariat', name + '.html'), 'utf8'));
    const signed = { reviewer: { name: 'Test' }, ReviewerPosition: 'CEO', signature: 'sig.png' };
    for (const [LetterContent, LetterSubject, expected] of [
      ['<p dir="rtl">Dear Sir, please see the attached report.</p>', 'موضوع', 'certificate'],
      ['<p style="font-family: Arial">گزارش IC به پیوست ارسال می‌شود.</p>', 'Report', 'letter'],
      ['<p>با سلام https://example.com/documents/download</p>', '', 'letter'],
      ['<p>&nbsp;</p>', 'Inspection report', 'certificate'],
      [undefined, undefined, 'letter'],
    ]) {
      const html = render({ ...signed, LetterContent, LetterSubject });
      assert.deepEqual(html.match(/atieh-\w+-seal\.png[^"]*/g), ['atieh-' + expected + '-seal.png?v=head-office-1']);
      assert.doesNotMatch(render({ ...signed, LetterContent, signature: null }), /atieh-\w+-seal\.png/);
    }
  });
}
