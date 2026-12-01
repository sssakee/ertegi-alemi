const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({ window: {} });
for (const name of ['data', 'data-plus', 'data-new-tales', 'learning', 'voices']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8'), context);
}
const { TALES, CHARS } = context.window.DATA;
assert.equal(new Set(TALES.map(t => t.id)).size, TALES.length);
for (const tale of TALES.filter(t => t.scenes)) {
  assert.ok(tale.source?.url, tale.id);
  assert.ok(tale.scenes.length);
  for (const id of tale.chars) assert.ok(CHARS[id], id);
  for (const scene of tale.scenes) {
    assert.ok(scene.text || scene.lines?.every(l => typeof l.t === 'string' && l.t.trim()));
    for (const line of scene.lines || [{ t: scene.text }]) {
      const actor = line.who != null ? scene.actors[line.who] : null;
      const role = actor ? actor.v || 'man' : 'narrator';
      assert.ok(context.window.VOICE_CLIPS.clips[role + '|' + line.t], tale.id + ': ' + line.t);
    }
  }
  for (const question of tale.quiz) {
    assert.ok(question.why?.trim(), question.q);
    assert.ok(question.a.length > 1 && new Set(question.a).size === question.a.length, question.q);
  }
}
const recordings = JSON.parse(fs.readFileSync(path.join(root, 'audio/recordings.json'), 'utf8'));
for (const [key, file] of Object.entries(context.window.VOICE_CLIPS.clips)) {
  assert.equal(recordings[file], key, file);
  assert.ok(fs.statSync(path.join(root, file)).size > 0, file);
}
console.log('Ертегі, сұрақ және дыбыс карталары тексерілді.');
