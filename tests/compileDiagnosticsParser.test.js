import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCompileDiagnostics } from '../src/bridge/compileDiagnosticsParser.js';

test('normalizes a successful empty Openness Messages tree', () => {
  assert.deepEqual(parseCompileDiagnostics({
    State: 'Success', ErrorCount: 0, WarningCount: 0, InfoCount: 0, Messages: []
  }), {
    errorCount: 0, warningCount: 0, infoCount: 0, compiledOk: true, diagnostics: []
  });
});

test('finds a compiler result nested under a PLC or HMI wrapper', () => {
  const result = parseCompileDiagnostics({
    PlcCompilerResult: {
      State: 'Failed', ErrorCount: 1,
      Messages: [{ State: 'Error', Message: 'PLC block FC_Main: undefined symbol at line 2' }]
    }
  });
  assert.equal(result.errorCount, 1);
  assert.equal(result.compiledOk, false);
  assert.equal(result.diagnostics[0].target, 'PLC block FC_Main');
});

test('flattens nested errors, warnings and info and retains compiler counts', () => {
  const result = parseCompileDiagnostics({
    State: 'Error', ErrorCount: 2, WarningCount: 1, InfoCount: 1,
    Messages: [
      {
        State: 'Error', Path: 'PLC_1/Program blocks/FC_Dose', Messages: [
          { State: 'Error', ErrorCode: 'C0102', Description: 'Syntax error near unexpected token END_IF', Network: 2,
            Location: { Line: 12, Column: 7 } },
          { State: 'Warning', Message: 'Deprecated instruction in block FC_Dose' }
        ]
      },
      { Severity: 'Info', Message: 'Compilation started' }
    ]
  });
  assert.deepEqual(
    [result.errorCount, result.warningCount, result.infoCount, result.compiledOk],
    [2, 1, 1, false]
  );
  assert.equal(result.diagnostics.length, 3);
  const syntax = result.diagnostics.find((entry) => entry.code === 'C0102');
  assert.equal(syntax.severity, 'error');
  assert.equal(syntax.target, 'PLC_1/Program blocks/FC_Dose');
  assert.deepEqual(syntax.location, { network: 2, line: 12, column: 7 });
  assert.equal(syntax.category, 'syntax');
  assert.match(syntax.repairHint, /instruction spelling/);
});

test('classifies SCL undefined symbol and type mismatch errors with repair hints', () => {
  const result = parseCompileDiagnostics({
    State: 'Error', Messages: [
      { Severity: 'Error', Message: 'SCL block FC_Mix: undefined variable BlendRate at line 19, column 11' },
      { Severity: 'Error', Message: 'Type mismatch: expected Real, received Int' }
    ]
  });
  assert.equal(result.errorCount, 2);
  assert.equal(result.compiledOk, false);
  assert.equal(result.diagnostics[0].category, 'undefined-symbol');
  assert.equal(result.diagnostics[0].target, 'FC_Mix');
  assert.deepEqual(result.diagnostics[0].location, { line: 19, column: 11 });
  assert.match(result.diagnostics[0].repairHint, /Declare the symbol/);
  assert.equal(result.diagnostics[1].category, 'type-mismatch');
  assert.match(result.diagnostics[1].repairHint, /variable types/);
});

test('classifies LAD IEC instance and pin failures', () => {
  const result = parseCompileDiagnostics({
    Messages: [
      { Severity: 'Error', Message: 'FB_Delay: TON instance Timer missing from FB Static declaration at network 3' },
      { Severity: 'Error', Message: 'LAD block FC_Run: pin PT needs a compatible operand (Error C1024)' }
    ]
  });
  assert.equal(result.errorCount, 2);
  assert.equal(result.diagnostics[0].category, 'instance-declaration');
  assert.match(result.diagnostics[0].repairHint, /FB Static/);
  assert.deepEqual(result.diagnostics[0].location, { network: 3 });
  assert.equal(result.diagnostics[1].category, 'compilation');
  assert.match(result.diagnostics[1].repairHint, /instruction pins/);
  assert.equal(result.diagnostics[1].code, 'C1024');
});

test('classifies a missing classic HMI tag binding', () => {
  const result = parseCompileDiagnostics({
    HmiCompilerResult: {
      Messages: [{ State: 'Error', Message: 'HMI screen Overview: tag TankSpeed binding cannot be resolved' }]
    }
  });
  assert.equal(result.compiledOk, false);
  assert.equal(result.diagnostics[0].target, 'HMI screen Overview');
  assert.equal(result.diagnostics[0].category, 'hmi-binding');
  assert.match(result.diagnostics[0].repairHint, /HMI tag/);
});

test('parses a multiline compiler log and extracts targets, source locations and hardware hints', () => {
  const result = parseCompileDiagnostics([
    'Compile succeeded with warnings',
    '[Warning] PLC block FC_Main: deprecated operand at line 8, column 2',
    'Error HMI screen Overview: HMI tag Speed is missing at line 14',
    '[Info] Hardware configuration validated'
  ].join('\n'));
  assert.equal(result.errorCount, 1);
  assert.equal(result.warningCount, 1);
  assert.equal(result.infoCount, 1);
  assert.equal(result.compiledOk, false);
  assert.equal(result.diagnostics[0].target, 'PLC block FC_Main');
  assert.deepEqual(result.diagnostics[0].location, { line: 8, column: 2 });
  assert.equal(result.diagnostics[1].category, 'hmi-binding');
  assert.equal(result.diagnostics[2].category, 'hardware-compilation');
});

test('uses explicit message arrays when error details are unreadable and avoids duplicate tree nodes', () => {
  const shared = { Severity: 'Warning', Message: 'Compiler compatibility warning' };
  const result = parseCompileDiagnostics({
    ErrorCount: 1, Errors: [{ Description: 'One compiler error with no readable code' }],
    Messages: [shared, shared]
  });
  assert.equal(result.errorCount, 1);
  assert.equal(result.warningCount, 1);
  assert.equal(result.compiledOk, false);
  assert.deepEqual(result.diagnostics.map((entry) => entry.severity).sort(), ['error', 'warning']);
});

test('handles empty and malformed values without throwing or claiming unreadable results passed', () => {
  for (const value of [null, undefined, '', '   ', 12, true, [], {}]) {
    assert.deepEqual(parseCompileDiagnostics(value), {
      errorCount: 0, warningCount: 0, infoCount: 0, compiledOk: null, diagnostics: []
    });
  }
  assert.equal(parseCompileDiagnostics({ ErrorCount: 1, State: 'Failed' }).compiledOk, false);
});

test('uses State for its own diagnostic and result without inheriting its severity', () => {
  const result = parseCompileDiagnostics({
    State: 'Error', Message: 'Compilation failed',
    Messages: [{ Text: 'Warning: unused operand' }, { Text: 'Info: compilation started' }]
  });
  assert.deepEqual(result.diagnostics.map(({ severity }) => severity), ['warning', 'info', 'error']);
  assert.equal(result.errorCount, 1);
  assert.equal(result.compiledOk, false);
});

test('keeps text-only diagnostics and applies prefixes before inherited severity', () => {
  const result = parseCompileDiagnostics({
    State: 'Success', Messages: [
      { Text: 'Warning: unused variable' },
      { Message: 'Compilation started' },
      { Severity: 'Info', Messages: [{ Text: '[Error] undefined symbol' }] }
    ]
  });
  assert.deepEqual(result.diagnostics.map(({ severity, message }) => [severity, message]), [
    ['warning', 'Warning: unused variable'], ['info', 'Compilation started'],
    ['error', '[Error] undefined symbol']
  ]);
  assert.equal(result.compiledOk, false);
});

test('requires positive evidence of success for empty, malformed or circular containers', () => {
  const circular = { Messages: [] };
  circular.Messages.push(circular);
  for (const input of [circular, { Messages: [] }, { Messages: 42 },
    { State: 'Unknown', ErrorCount: 0, Messages: [{}] }, { ErrorCount: [1] }]) {
    assert.deepEqual(parseCompileDiagnostics(input), {
      errorCount: 0, warningCount: 0, infoCount: 0, compiledOk: null, diagnostics: []
    });
  }
  assert.equal(parseCompileDiagnostics({ Success: true, Messages: [] }).compiledOk, true);
  assert.equal(parseCompileDiagnostics({ Messages: [{ Text: 'Info: compile finished' }] }).compiledOk, true);
  assert.equal(parseCompileDiagnostics({ ErrorCount: 1, Messages: [] }).compiledOk, false);
});
