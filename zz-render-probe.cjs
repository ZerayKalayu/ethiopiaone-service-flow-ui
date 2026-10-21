const { readFileSync, writeFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

const xml = readFileSync('C:/Users/Yarez/AppData/Local/Temp/opencode/def25.bpmn', 'utf8');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true });
global.SVGElement = dom.window.SVGElement;
global.Element = dom.window.Element;
global.HTMLElement = dom.window.HTMLElement;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
global.MutationObserver = dom.window.MutationObserver;

const NavigatedViewer = require('bpmn-js/lib/NavigatedViewer').default;
const Modeler = require('bpmn-js/lib/Modeler').default;

async function render(Klass, out) {
  const el = document.createElement('div');
  el.style.width = '1200px';
  el.style.height = '800px';
  document.body.appendChild(el);
  const inst = new Klass({ container: el });
  await inst.importXML(xml);
  const svg = await inst.saveSVG({ format: 'svg' });
  writeFileSync(out, svg.svg);
  inst.destroy();
}

(async () => {
  await render(NavigatedViewer, 'C:/Users/Yarez/AppData/Local/Temp/opencode/nav.svg');
  console.log('navigated viewer done');
  await render(Modeler, 'C:/Users/Yarez/AppData/Local/Temp/opencode/modeler.svg');
  console.log('modeler done');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});