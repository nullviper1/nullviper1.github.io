const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '..', 'terminal.js'), 'utf8');

function createTerminal() {
  const lines = [];
  const opened = [];
  const handlers = {};
  const input = { value: '', addEventListener() {} };
  const form = {
    querySelector: () => input,
    addEventListener: (event, handler) => { handlers[event] = handler; },
  };
  const output = {
    append: (line) => lines.push(line.textContent),
    replaceChildren: () => { lines.length = 0; },
  };
  const elements = { '.term-out': output, '.term form': form, '.term': {} };
  let resolveFetch;
  let rejectFetch;
  const request = new Promise((resolve, reject) => {
    resolveFetch = resolve;
    rejectFetch = reject;
  });

  runInNewContext(source, {
    document: {
      querySelector: (selector) => elements[selector],
      querySelectorAll: () => [],
      createElement: () => ({}),
    },
    fetch: () => request,
    window: { open: (url) => opened.push(url) },
  });

  return {
    lines,
    opened,
    resolveFetch,
    rejectFetch,
    run(command) {
      input.value = command;
      handlers.submit({ preventDefault() {} });
    },
  };
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('project commands explain that the catalog is still loading', () => {
  const terminal = createTerminal();
  for (const command of ['projects', 'ls', 'show example', 'open example']) {
    terminal.run(command);
    assert.match(terminal.lines.at(-1), /project list is loading/i);
  }
  assert.deepEqual(terminal.opened, []);
});

test('project commands work after the catalog loads', async () => {
  const terminal = createTerminal();
  terminal.resolveFetch({
    ok: true,
    json: async () => ({ projects: [{
      name: 'example', flagship: true, summary: 'Test project',
      result: 'Test result', repo: 'https://example.com/project',
    }] }),
  });
  await settle();
  terminal.run('projects');
  assert.equal(terminal.lines.at(-1), '* example');
  terminal.run('show example');
  assert.deepEqual(terminal.lines.slice(-2), ['Test project', 'Test result']);
  terminal.run('open example');
  assert.deepEqual(terminal.opened, ['https://example.com/project']);
  terminal.run('show missing');
  assert.match(terminal.lines.at(-1), /no project called missing/);
});

test('HTTP errors and invalid catalogs report the load failure', async () => {
  for (const response of [
    { ok: false, json: async () => ({ projects: [] }) },
    { ok: true, json: async () => ({ projects: null }) },
  ]) {
    const terminal = createTerminal();
    terminal.resolveFetch(response);
    await settle();
    for (const command of ['projects', 'show example', 'open example']) {
      terminal.run(command);
      assert.match(terminal.lines.at(-1), /project list did not load/i);
    }
    assert.deepEqual(terminal.opened, []);
  }
});

test('a network failure remains visible when retrying a command', async () => {
  const terminal = createTerminal();
  terminal.rejectFetch(new Error('network offline'));
  await settle();
  terminal.run('ls');
  assert.match(terminal.lines.at(-1), /project list did not load/i);
});

test('an empty loaded catalog reports no projects explicitly', async () => {
  const terminal = createTerminal();
  terminal.resolveFetch({ ok: true, json: async () => ({ projects: [] }) });
  await settle();
  terminal.run('projects');
  assert.equal(terminal.lines.at(-1), 'No projects available.');
});
