// Le navigateur des essais. Sur téléphone, six outils sont rangés derrière « Plus » : p.click('.outil[data-p="journal"]') y passe tout seul, comme le ferait un doigt.
const { chromium } = require('playwright');
const RANGE = /data-a="volet"|\.outil\[data-p="(musiques|pnj|rencontre|voyage|journal)"\]/;
let pret = false;
exports.chromium = Object.assign(Object.create(chromium), {
  async launch(options) {
    const b = await chromium.launch(options);
    if (!pret) {
      pret = true; const p = await b.newPage(); const proto = Object.getPrototypeOf(p); const clic = proto.click; await p.close();
      proto.click = async function (selecteur, o) {
        if (RANGE.test(selecteur) && await this.$('[data-a="plus"]') && !(await this.$(selecteur))) await clic.call(this, '[data-a="plus"]');
        return clic.call(this, selecteur, o);
      };
    }
    return b;
  },
});
