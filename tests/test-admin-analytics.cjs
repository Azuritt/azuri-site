const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const elements = {};
function element() {
  return {
    value: '', style: {}, children: [],
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    setAttribute() {}, addEventListener() {}, add() {}
  };
}
const document = {
  getElementById: id => elements[id] ??= element(),
  createElement: element,
  createElementNS: element
};
document.getElementById('analyticsRange').value = '7';
const context = vm.createContext({document, Option: class {}, window: {}});
// Simulate a browser that prints en-CA dates as MM/DD/YYYY and lacks Array.at.
vm.runInContext(`
  delete Array.prototype.at;
  const OriginalFormatter = Intl.DateTimeFormat;
  Intl.DateTimeFormat = function(locale, options) {
    return new OriginalFormatter(locale === 'en-CA' ? 'en-US' : locale, options);
  };
`, context);
vm.runInContext(fs.readFileSync(require.resolve('../analytics.js'), 'utf8'), context);

const { AZURI_ANALYTICS, renderAzuriAnalytics } = context.window;
const orders = [{status:'Paid', created_at:'2026-01-01T03:30:00Z', total:500, items:[]}];
const {buckets} = AZURI_ANALYTICS.summarize(orders, 2, new Date('2026-01-01T04:30:00Z'));
assert.equal(buckets[0].date, '2025-12-31');
assert.equal(buckets[0].revenue, 500);
assert.equal(buckets[1].date, '2026-01-01');
assert.equal(buckets[1].revenue, 0);

renderAzuriAnalytics([]);
const rows = elements.revenueData.children;
assert.equal(rows.length, 7);
assert.equal(elements.chartPeriod.textContent, rows[0].children[0].textContent + ' – ' + rows[6].children[0].textContent);
