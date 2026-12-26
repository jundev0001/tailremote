import test from 'node:test';
import assert from 'node:assert/strict';

import { createKeyCodeResolver } from '../web/input-soft-keyboard.js';

function makeEvent(type, { key = '', code = '', location = 0, keyCode = 0, repeat = false } = {}) {
  return { type, key, code, location, keyCode, repeat };
}

test('createKeyCodeResolver resolves empty-code Shift, Control, Alt, and Meta by location', () => {
  const held = new Set();
  const resolver = createKeyCodeResolver(held);

  const cases = [
    ['Shift', 1, 'ShiftLeft', 2, 'ShiftRight'],
    ['Control', 1, 'ControlLeft', 2, 'ControlRight'],
    ['Alt', 1, 'AltLeft', 2, 'AltRight'],
    ['Meta', 1, 'MetaLeft', 2, 'MetaRight'],
  ];

  for (const [key, leftLoc, leftCode, rightLoc, rightCode] of cases) {
    const downL = resolver.resolveEvent(makeEvent('keydown', { key, code: '', location: leftLoc }));
    assert.equal(downL, leftCode);
    held.add(downL);

    const downR = resolver.resolveEvent(makeEvent('keydown', { key, code: '', location: rightLoc }));
    assert.equal(downR, rightCode);
    held.add(downR);

    const upL = resolver.resolveEvent(makeEvent('keyup', { key, code: '', location: leftLoc }));
    assert.equal(upL, leftCode);
    held.delete(upL);

    const upR = resolver.resolveEvent(makeEvent('keyup', { key, code: '', location: 0 }));
    assert.equal(upR, rightCode);
    held.delete(upR);
  }
});

test('createKeyCodeResolver resolves degraded IME modifier events by keyCode when code is empty', () => {
  const held = new Set();
  const resolver = createKeyCodeResolver(held);

  // Degraded Shift (key: 'Process', keyCode: 16)
  const shiftDown = resolver.resolveEvent(makeEvent('keydown', { key: 'Process', code: '', keyCode: 16, location: 1 }));
  assert.equal(shiftDown, 'ShiftLeft');
  held.add(shiftDown);
  const shiftUp = resolver.resolveEvent(makeEvent('keyup', { key: 'Process', code: '', keyCode: 16, location: 0 }));
  assert.equal(shiftUp, 'ShiftLeft');
  held.delete(shiftUp);

  // Degraded Control (key: 'Process', keyCode: 17)
  const ctrlDown = resolver.resolveEvent(makeEvent('keydown', { key: 'Process', code: '', keyCode: 17, location: 1 }));
  assert.equal(ctrlDown, 'ControlLeft');
  held.add(ctrlDown);
  const ctrlUp = resolver.resolveEvent(makeEvent('keyup', { key: 'Process', code: '', keyCode: 17, location: 0 }));
  assert.equal(ctrlUp, 'ControlLeft');
  held.delete(ctrlUp);

  // Degraded MetaLeft / MetaRight (keyCode 91 / 92 with location 0)
  const metaL = resolver.resolveEvent(makeEvent('keydown', { key: 'Unidentified', code: '', keyCode: 91 }));
  assert.equal(metaL, 'MetaLeft');
  held.add(metaL);
  const metaR = resolver.resolveEvent(makeEvent('keydown', { key: 'Unidentified', code: '', keyCode: 92 }));
  assert.equal(metaR, 'MetaRight');
  held.add(metaR);
  assert.equal(resolver.resolveEvent(makeEvent('keyup', { key: 'Unidentified', code: '', keyCode: 92 })), 'MetaRight');
  held.delete('MetaRight');
  assert.equal(resolver.resolveEvent(makeEvent('keyup', { key: 'Unidentified', code: '', keyCode: 91 })), 'MetaLeft');
  held.delete('MetaLeft');
});

test('createKeyCodeResolver preserves empty-code HangulMode -> Lang1 on degraded Alt keyup', () => {
  const held = new Set();
  const resolver = createKeyCodeResolver(held);

  const down = resolver.resolveEvent(makeEvent('keydown', { key: 'HangulMode', code: '', keyCode: 21, location: 2 }));
  assert.equal(down, 'Lang1');
  held.add(down);

  const up = resolver.resolveEvent(makeEvent('keyup', { key: 'Alt', code: '', keyCode: 18, location: 2 }));
  assert.equal(up, 'Lang1');
  held.delete(up);
});

test('createKeyCodeResolver handles overlapping empty-code ControlLeft + ControlRight with location 0 keyups', () => {
  const held = new Set();
  const resolver = createKeyCodeResolver(held);

  const first = resolver.resolveEvent(makeEvent('keydown', { key: 'Control', code: '', location: 1 }));
  assert.equal(first, 'ControlLeft');
  held.add(first);

  const second = resolver.resolveEvent(makeEvent('keydown', { key: 'Control', code: '', location: 2 }));
  assert.equal(second, 'ControlRight');
  held.add(second);

  const rel1 = resolver.resolveEvent(makeEvent('keyup', { key: 'Control', code: '', location: 0 }));
  assert.equal(rel1, 'ControlRight');
  held.delete(rel1);

  const rel2 = resolver.resolveEvent(makeEvent('keyup', { key: 'Control', code: '', location: 0 }));
  assert.equal(rel2, 'ControlLeft');
  held.delete(rel2);
});
