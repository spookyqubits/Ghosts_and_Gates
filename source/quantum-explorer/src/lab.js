'use strict';
const $ = id => document.getElementById(id);
const on = (id, event, listener) => $(id).addEventListener(event, listener);
const click = (id, listener) => on(id, 'click', listener);
const say = (id, message) => { $(id).textContent = message; };
const show = (id, visible) => { $(id).hidden = !visible; };
const fmt = (number, places = 2) => (Math.abs(number) < 0.5 * 10 ** -places ? 0 : number).toFixed(places);
const randomInt = (count, random = Math.random) => Math.floor(random() * count);

function element(tag, text, attrs = {}) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  for (const [key, value] of Object.entries(attrs)) result.setAttribute(key, value);
  return result;
}

function rows(id, data) {
  $(id).replaceChildren(...data.map(([label, ...values]) => {
    const row = element('tr');
    row.append(element('th', label, {scope:'row'}), ...values.map(value => element('td', value)));
    return row;
  }));
}

function percent(probability) { return `${fmt(100 * probability, 1)}%`; }

function bellMessage(random = Math.random) { return [randomInt(2, random), randomInt(2, random)]; }

function bellCorrection([phase, bit]) { return ['I', 'X', 'Z', 'XZ'][phase * 2 + bit]; }

function runLog(id, headings, maxEntries = 30) {
  const body = element('tbody');
  const header = element('tr');
  header.append(...headings.map(label => element('th', label, {scope:'col'})));
  const table = element('table', undefined, {'aria-label': headings[0] + ' history'});
  const head = element('thead');
  head.append(header);
  table.append(head, body);
  const download = element('button', 'Download results CSV', {type:'button', class:'secondary'});
  download.disabled = true;
  $(id).append(table, download);
  const entries = [];
  download.addEventListener('click', () => {
    const encode = value => '"' + String(value).replaceAll('"', '""') + '"';
    const csv = [headings, ...entries].map(row => row.map(encode).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
    const link = element('a', undefined, {href:url, download: id + '.csv'});
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  return values => {
    entries.unshift(values);
    if (entries.length > maxEntries) entries.pop();
    const row = element('tr');
    row.append(...values.map(value => element('td', value)));
    body.prepend(row);
    if (body.children.length > maxEntries) body.lastElementChild.remove();
    download.disabled = false;
  };
}
