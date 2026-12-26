const test = require('node:test');
const assert = require('node:assert/strict');
const {digits} = require('./themes');

function clock() {
  const doc = {
    defaultView: {matchMedia: () => ({matches:false})},
    createElement() {
      return {
        ownerDocument:doc, dataset:{}, children:[], setAttribute(){},
        appendChild(el) {
          this.children.push(el);
          el.remove=()=>this.children.splice(this.children.indexOf(el),1);
        }
      };
    }
  };
  const node=doc.createElement();
  node.closest=()=>true;
  node.replaceChildren=()=>{node.children=[];};
  node.classList={toggle(name,on){node[name]=on;}};
  return Object.defineProperty(node,'textContent',{
    get(){return this.children.map(tile=>tile.textContent).join('');}
  });
}

test('Flip adjusts for three-digit minutes and animates only changed tiles',()=>{
  const node=clock();
  digits(node,'100:00');
  assert.equal(node['tpf-wide'],true);
  digits(node,'99:59');
  assert.equal(node['tpf-wide'],false);
  digits(node,'99:58');
  assert.equal(node.textContent,'99:58');
  assert.deepEqual(node.children.map(tile=>tile.children.length),[0,0,0,0,1]);
  const tile=node.children[4];
  const flap=tile.children[0];
  assert.equal(flap.children[0].dataset.old,'9');
  assert.equal(flap.dataset.next,'8');
  flap.onanimationend({animationName:'tpf-unfold'});
  assert.equal(tile.children.length,0);
  node.ownerDocument.defaultView.matchMedia=()=>({matches:true});
  digits(node,'99:57');
  assert.equal(tile.children.length,0);
  assert.equal(node.textContent,'99:57');
});
