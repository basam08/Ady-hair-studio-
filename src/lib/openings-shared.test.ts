import assert from "node:assert/strict";
import { test } from "node:test";
import { blocksForDate, blocksOverlap, groupOpenings, isOpenOnDate, weekdayOfKey } from "./openings-shared";

// 2026-12-13 es domingo (cerrado en el horario normal); 2026-12-15 es martes (abierto); 2026-12-25 es festivo fijo.
test("weekdayOfKey no depende de la zona horaria", () => {
  assert.equal(weekdayOfKey("2026-12-13"), 0);
  assert.equal(weekdayOfKey("2026-12-14"), 1);
  assert.equal(weekdayOfKey("2026-12-15"), 2);
});

test("sin apertura especial vale el horario normal: domingo cerrado, martes abierto", () => {
  assert.equal(isOpenOnDate("2026-12-13", 0), false);
  assert.equal(isOpenOnDate("2026-12-15", 2), true);
});

test("una apertura especial abre un domingo cerrado", () => {
  const special = { "2026-12-13": [{ open: "10:00", close: "14:00" }] };
  assert.equal(isOpenOnDate("2026-12-13", 0, special), true);
  assert.deepEqual(blocksForDate("2026-12-13", 0, special), [{ open: "10:00", close: "14:00" }]);
});

test("una apertura especial también abre un festivo fijo", () => {
  assert.equal(isOpenOnDate("2026-12-25", 5), false);
  assert.equal(isOpenOnDate("2026-12-25", 5, { "2026-12-25": [{ open: "11:00", close: "13:00" }] }), true);
});

test("la apertura especial manda sobre el horario del día (no se suman)", () => {
  const b = blocksForDate("2026-12-15", 2, { "2026-12-15": [{ open: "12:00", close: "13:00" }] });
  assert.deepEqual(b, [{ open: "12:00", close: "13:00" }]);
});

test("una apertura de otro día no afecta", () => {
  assert.equal(isOpenOnDate("2026-12-20", 0, { "2026-12-13": [{ open: "10:00", close: "14:00" }] }), false);
});

test("groupOpenings agrupa por día y ordena las franjas", () => {
  const g = groupOpenings([
    { dateKey: "2026-12-13", open: "15:00", close: "20:00" },
    { dateKey: "2026-12-13", open: "10:00", close: "14:00" },
    { dateKey: "2026-12-20", open: "10:00", close: "12:00" },
  ]);
  assert.deepEqual(g["2026-12-13"], [{ open: "10:00", close: "14:00" }, { open: "15:00", close: "20:00" }]);
  assert.equal(Object.keys(g).length, 2);
});

test("blocksOverlap: pegadas no se pisan, solapadas sí", () => {
  assert.equal(blocksOverlap({ open: "10:00", close: "14:00" }, { open: "14:00", close: "18:00" }), false);
  assert.equal(blocksOverlap({ open: "10:00", close: "14:00" }, { open: "13:00", close: "18:00" }), true);
});
